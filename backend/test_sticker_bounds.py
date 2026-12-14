from io import BytesIO
import unittest
from PIL import Image,ImageDraw
from photo_stickers import prepare_sticker

class StickerBoundsTest(unittest.TestCase):
    def test_subject_dimensions_are_independent_of_transparent_margins(self):
        for size,offset in [(500,10),(2100,1000)]:
            with self.subTest(size=size):
                image=Image.new("RGBA",(size,size))
                ImageDraw.Draw(image).ellipse((offset,offset,offset+94,offset+164),fill=(90,50,95,255))
                source=BytesIO()
                image.save(source,"PNG")
                meta,data=prepare_sticker(source.getvalue())
                self.assertEqual((meta["width"],meta["height"]),(size,size))
                with Image.open(BytesIO(data)) as sticker:
                    self.assertEqual(sticker.size,(meta["sticker_width"],meta["sticker_height"]))
                    self.assertGreater(sticker.height,165)
                    self.assertLess(sticker.width,130)
                    self.assertEqual(sticker.getpixel((0,0))[3],0)
