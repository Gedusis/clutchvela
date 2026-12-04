# Synthetic English narration, generated locally. No recorded speaker is imitated.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$cvVoiceDir = Join-Path $PSScriptRoot '..\.openai\generated-voice'
New-Item -ItemType Directory -Force -Path $cvVoiceDir | Out-Null
$cvLines = @(
  'You practise every day. But what are you actually improving?',
  'Better aim starts with understanding what needs work.',
  'A focused routine. Drills that fit your game. And feedback you can put into practice.',
  'Train with a plan. Review your progress. Build consistency.',
  'Clutch Vela. Find your focus.'
)
$cvSpeaker = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
  $cvMaleVoice = $cvSpeaker.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Gender -eq 'Male' -and $_.VoiceInfo.Culture.Name -eq 'en-US' } | Select-Object -First 1
  if (-not $cvMaleVoice) { throw 'An enabled English male Windows voice is required.' }
  $cvSpeaker.SelectVoice($cvMaleVoice.VoiceInfo.Name)
  $cvSpeaker.Rate = 0
  for ($cvPart = 0; $cvPart -lt $cvLines.Count; $cvPart++) {
    $cvSpeaker.SetOutputToWaveFile((Join-Path $cvVoiceDir "$cvPart.wav"))
    $cvSpeaker.Speak($cvLines[$cvPart])
    $cvSpeaker.SetOutputToNull()
  }
  Write-Output 'Generated five synthetic narration segments.'
} finally { $cvSpeaker.Dispose() }
