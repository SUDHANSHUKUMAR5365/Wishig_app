"""Create a photographic die-cut only when the silhouette can be separated safely."""
from io import BytesIO

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError


def prepare_sticker(data):
    try:
        with Image.open(BytesIO(data)) as source:
            if source.width * source.height > 32_000_000 or getattr(source, "is_animated", False):
                return {}, None
            upright = ImageOps.exif_transpose(source)
            result = {"width": upright.width, "height": upright.height}
            transparent = False
            if "A" in upright.getbands() or "transparency" in upright.info:
                upright = upright.convert("RGBA")
                channel = upright.getchannel("A")
                transparent = sum(channel.histogram()[:10]) >= upright.width*upright.height*.12
                bounds = channel.getbbox()
                if not bounds:
                    return result, None
                if transparent:
                    upright = upright.crop(bounds)
            upright.thumbnail((1680, 1680), Image.Resampling.LANCZOS)
            rgba = np.array(upright.convert("RGBA"))
    except (OSError, ValueError, Image.DecompressionBombError, UnidentifiedImageError):
        return {}, None

    rgb, alpha = rgba[:, :, :3], rgba[:, :, 3]
    h, w = alpha.shape
    if min(h, w) < 48:
        return result, None
    scale = min(1, 480 / max(w, h))
    sample = cv2.resize(rgb, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    detector = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    faces = detector.detectMultiScale(cv2.cvtColor(sample, cv2.COLOR_RGB2GRAY), 1.1, 5, minSize=(20,20))
    if len(faces) > 1:
        return result, None
    if not transparent:
        # Opaque photographs require a single detected face and an exceptionally uniform surround.
        if len(faces) != 1:
            return result, None
        edges = np.concatenate((rgb[0], rgb[-1], rgb[:,0], rgb[:,-1]))
        background = np.median(edges, axis=0)
        distance = np.max(np.abs(rgb.astype(np.float32) - background), axis=2)
        if np.percentile(np.abs(edges - background), 98) > 8:
            return result, None
        mask = (distance > 19).astype(np.uint8)
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        contours = sorted(contours, key=cv2.contourArea, reverse=True)
        if not contours or any(cv2.contourArea(c) > h*w*.001 for c in contours[1:]):
            return result, None
        silhouette = cv2.drawContours(np.zeros_like(mask), contours[:1], -1, 255, cv2.FILLED)
        if not .12 < silhouette.mean()/255 < .78 or np.any(np.concatenate((silhouette[0],silhouette[-1],silhouette[:,0],silhouette[:,-1]))):
            return result, None
        x,y,fw,fh = (faces[0]/scale).astype(int)
        if silhouette[y:y+fh,x:x+fw].min() != 255:
            return result, None
        alpha = cv2.GaussianBlur(silhouette,(3,3),.65)
    elif np.count_nonzero(alpha > 100) < 64:
        return result, None

    bounds = Image.fromarray(alpha).getbbox()
    if not bounds:
        return result, None
    left, top, right, bottom = bounds
    rgba = rgba[top:bottom,left:right].copy()
    rgba[:,:,3] = alpha[top:bottom,left:right]
    h,w = rgba.shape[:2]
    pad = max(4, round(max(h,w)*.009)) + 2
    subject = Image.new("RGBA", (w+2*pad,h+2*pad))
    subject.paste(Image.fromarray(rgba), (pad,pad))
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*pad-1,2*pad-1))
    outline = cv2.dilate(np.array(subject.getchannel("A")), kernel)
    white = Image.new("RGBA", subject.size, "white")
    white.putalpha(Image.fromarray(cv2.GaussianBlur(outline,(3,3),.55)))
    white.alpha_composite(subject)
    stream = BytesIO()
    white.save(stream, "WEBP", quality=90, method=4)
    result.update(sticker_width=white.width, sticker_height=white.height)
    return result, stream.getvalue()
