# Run from the project root after demo-media.cjs. Both tutorials are silent.
$ErrorActionPreference = 'Stop'
$folder = (Resolve-Path 'output/phase34/fixtures').Path
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voice.SetOutputToWaveFile((Join-Path $folder 'voice.wav'))
    $voice.Speak("Happy birthday, Mira. Here's to one more sunset, another long walk and every little adventure still ahead of us.")
} finally {
    $voice.Dispose()
}
# A test signal for the upload control, excluded from the exported celebration.
$encoder = if ($env:FFMPEG) { $env:FFMPEG } else { 'ffmpeg' }
& $encoder -loglevel error -y -f lavfi -i 'sine=frequency=440:duration=20:sample_rate=22050' (Join-Path $folder 'tone.wav')
if ($LASTEXITCODE -ne 0) { throw "Could not create test signal" }
