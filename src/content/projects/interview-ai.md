---
title: "Keeping the Umms: Building Speech-to-Text for an AI Interview Coach"
description: Building the listening part of an AI interviewer, from sound waves to words.
tags:
  - Speech Recognition
  - Audio
  - Machine Learning
  - macOS
  - CoreML
date: 2026-07-07
featured: true
---

## Overview

In my earlier projects at the Apple Developer Institute for AIML, teams formed around shared interests. I found my people through art, and then through board games.

This time, nobody chose. The teams were already decided for us. So before there was any app, there was another challenge: learning to work with the people we were given, without a shared hobby to start from.

My team was Surya, Nico, and me. And at first, our ideas had nothing in common either:

- I wanted to make a **voice journal**.
- Surya wanted an AI that could help his friend **practice for interviews**.
- Nico wanted to help people **learn guitar** by listening to how they strum.

Three people, three completely different apps. So we talked it through, and one question helped us decide: which idea would teach all of us the most about audio?

The interview won. To hold a conversation, an app has to listen and then talk back. That is called **speech-to-speech**, and one way to build it is a **cascade**: speech becomes text, a language model works with that text, and the reply becomes speech again. Each of us could learn one part of the chain deeply, and together the parts would make something useful. A win for everyone.

The result is **Interview AI**, an app for practicing job interviews out loud. An AI interviewer asks a question, you answer by speaking, and it responds with the next one. We split it into three parts:

- **Speech to text** (my part): turn the spoken answer into words.
- **Language model** (Surya): run the interview and decide what to ask.
- **Text to speech** (Nico): give the interviewer a voice.

<figure class="my-8">
  <img src="/projects/interview-ai/team-light.png" alt="A loop of four steps: your voice, speech to text by Nana, language model by Surya, text to speech by Nico, and back to your voice with the next question" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/team-dark.png" alt="A loop of four steps: your voice, speech to text by Nana, language model by Surya, text to speech by Nico, and back to your voice with the next question" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">One turn of the interview. Each of us built one step, and each step depends on the one before it.</figcaption>
</figure>

The split was clean, but it also meant we needed each other. If my part mishears you, Surya's model asks about something you never said, and Nico's voice says it beautifully.

And I have to admit something: **I had never worked with audio data before.** Tables, yes. Images, yes. Text, yes. But sound? I could not picture it. What does a computer even hold when it "has" a voice? Where are the rows and columns?

This post follows that question, from a sound wave to a sentence. Along the way it runs into an unusual need. In an interview, *how* you speak matters as much as what you say. An "umm" here, a long silence there: these are signs of how fluent and how comfortable someone sounds. This side of speech is called **paralinguistic**, and we wanted the app to give feedback on it. So I needed a speech model that would catch every "umm" instead of quietly cleaning it away.

## What does sound look like?

Before building anything, I made a notebook that takes one recording apart, step by step, and draws every stage. I did not want to only call a model and get text back. I wanted to see what happens in between.

For this post I made a new example, so that no real person's voice is on display. I wrote a short script in which a candidate called Jason explains what JSON is, in casual Indonesian mixed with English. It has short pauses, long pauses, and plenty of "eee" (our "umm"), "kayak" (like), and "gitu" (you know). A computer voice [1] reads it, adjusted to sound like a man. The voice is artificial, but every transcript of it below is a real answer from Whisper.

Press play and listen:

<figure class="my-8">
  <audio controls preload="metadata" src="/projects/interview-ai/jason-explains-json.mp3" aria-label="Jason explains JSON in Indonesian, 30 seconds" class="w-full dark:[color-scheme:dark]"></audio>
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Jason explains JSON, 30 seconds. The voice is made by a computer, not a real person.</figcaption>
</figure>

> "Halo, nama saya Jason. Eee, hari ini saya mau jelasin, apa namanya, JSON file. Jadi, JSON itu, eee, kayak format teks, buat simpan data, gitu. Eee, misalnya, kita punya data user, terus, eee, dikirim ke server. Nah, datanya itu, kayak dibungkus, eee, di dalam JSON file, gitu. Basically, gampang sih."
>
> *Hi, my name is Jason. Umm, today I want to explain, what is it called, a JSON file. So, JSON is, umm, like a text format, for storing data, you know. Umm, for example, we have user data, then, umm, it is sent to a server. Well, the data is, like, wrapped, umm, inside a JSON file, you know. Basically, it's easy.*

Why JSON? Say the name "Jason" and the format "JSON" out loud, and you will see the trouble coming.

### Amplitude: how strong

Sound is air pressure going up and down. A microphone measures that pressure many times per second and writes each measurement as a number. That number is the **amplitude**. Far from zero means loud, close to zero means quiet.

How many times per second? For speech models, usually 16,000. This is the **sample rate**, 16 kHz.

<figure class="my-8">
  <img src="/projects/interview-ai/sound-to-numbers-light.png" alt="A 3.95 second waveform, zoomed to 32 milliseconds where one cycle lasts 7.1 milliseconds or 140 hertz, then zoomed to 5 milliseconds with 80 separate sample points" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/sound-to-numbers-dark.png" alt="A 3.95 second waveform, zoomed to 32 milliseconds where one cycle lasts 7.1 milliseconds or 140 hertz, then zoomed to 5 milliseconds with 80 separate sample points" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The same sound, three zoom levels. At the last one, every dot is one number in the file.</figcaption>
</figure>

So that was my answer. A voice is one very long column of numbers. My 30-second clip is about 485,000 of them.

It was a relief, and also a problem. Which of those 485,000 numbers is the word "JSON"?

### Frequency: how high

Look at the middle picture again. The wave repeats itself about every 7 milliseconds, or 140 times per second. That is its **frequency**, 140 Hz, and we hear it as the pitch of the voice.

But a voice is never one frequency. It is many of them stacked together, and the mix is what makes an "a" sound different from an "i". To see the mix, I cut out a slice of 25 milliseconds and apply a **Fourier transform**. It takes a complicated wave and tells you which simple waves it is made of. Think of tasting a soup and getting the recipe back.

<figure class="my-8">
  <img src="/projects/interview-ai/frequencies-light.png" alt="On the left, 25 milliseconds of a sound wave. On the right, its frequencies from 0 to 4 kilohertz, with evenly spaced peaks and the strongest one near 560 hertz" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/frequencies-dark.png" alt="On the left, 25 milliseconds of a sound wave. On the right, its frequencies from 0 to 4 kilohertz, with evenly spaced peaks and the strongest one near 560 hertz" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The same 25 milliseconds, seen as a wave and as its recipe. The peaks are evenly spaced, 140 Hz apart, because they are multiples of the pitch. The strongest one here is near 560 Hz.</figcaption>
</figure>

### Spectrogram: turning sound into a picture

One slice tells you about one moment. Move the slice forward by 10 milliseconds, do it again, and keep going. Put all the results side by side, and you get a **spectrogram**: time from left to right, frequency from bottom to top, and color for strength.

This was the moment audio finally made sense to me. **Sound had become an image**, and images I had met before.

<figure class="my-8">
  <img src="/projects/interview-ai/spectrogram-mel-light.png" alt="The same speech as a waveform, a spectrogram and a log-mel spectrogram, lined up with the words Jason, itu, eee, kayak, format, text, buat" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/spectrogram-mel-dark.png" alt="The same speech as a waveform, a spectrogram and a log-mel spectrogram, lined up with the words Jason, itu, eee, kayak, format, text, buat" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Three views of the same 3.95 seconds, lined up with the words Whisper wrote. The gold bar is a hesitation sound, "eee".</figcaption>
</figure>

The last view is the **log-mel spectrogram**. Our ears notice a small change between low notes much better than the same change between high ones. The mel scale, first measured with human listeners in 1937 [2], bends the frequency axis to match. Low sounds get more room, high sounds get less. This is what the speech model actually receives. It never sees the raw wave.

Now find the "eee" in the picture. It is long, flat, and steady. In real speech, that is a voice staying in one place while the brain looks for the next word. **You can see what thinking looks like.** Keep that in mind, because it is about to disappear.

## From picture to words

### The short version

Speech-to-text (STT), also called automatic speech recognition, does three things:

1. **Turn the sound into a picture** of its frequencies over time.
2. **Listen**: find the patterns in that picture.
3. **Write**: produce the most likely words, one piece at a time.

The third step surprised me. The model does not look up each sound in a dictionary. It *writes*, the way a language model does, while paying attention to the audio.

### The longer version: inside Whisper

I used **Whisper**, an open model from OpenAI. The original version was trained on 680,000 hours of audio in many languages [3]. The one I chose, **large-v3**, has about 1.55 billion parameters [4].

<figure class="my-8">
  <img src="/projects/interview-ai/whisper-inside-light.png" alt="Thirty seconds of log-mel spectrogram goes into an encoder with 32 layers, then a decoder with 32 layers that writes one token at a time, such as eee after Jadi Jason itu" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/whisper-inside-dark.png" alt="Thirty seconds of log-mel spectrogram goes into an encoder with 32 layers, then a decoder with 32 layers that writes one token at a time, such as eee after Jadi Jason itu" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">How Whisper writes a sentence. The words in the example are from the same clip.</figcaption>
</figure>

- **The window.** Whisper always works on 30 seconds at a time. Shorter audio is filled with silence, longer audio is cut into windows. For large-v3, each window is a picture with 128 mel bands and 3,000 time steps.
- **The encoder** reads the whole picture and turns it into a description of what is happening in the sound.
- **The decoder** writes. It starts with special tokens that act like instructions: `<|id|>` for Indonesian and `<|transcribe|>` for "write down what you hear". Then it predicts the next piece of text, adds it to the sentence, and predicts again.
- **The extras.** It can also report when each word starts and ends, and how confident it was. For most apps these are nice to have. For mine they were essential.

## Please keep the "umm"

By default, Whisper gives you a tidy transcript. For subtitles or meeting notes, that is perfect.

An interview coach needs the opposite. If you said "eee" five times in one answer, that is exactly what the app should tell you. Psychologists have argued that "uh" and "um" are not just noise: speakers use them to signal that a delay is coming [5].

So I needed a **verbatim** transcript, with every hesitation included. Here is the same clip, transcribed twice by the same model:

<figure class="my-8">
  <img src="/projects/interview-ai/verbatim-light.png" alt="Two transcripts of the same clip. The default one has no hesitation sounds. The one with an example prompt keeps all five eee sounds" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/verbatim-dark.png" alt="Two transcripts of the same clip. The default one has no hesitation sounds. The one with an example prompt keeps all five eee sounds" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The full clip under both settings. Only the settings changed, not the model or the audio.</figcaption>
</figure>

The script has five "eee" sounds. The default settings wrote down **zero**. The verbatim settings wrote down **all five**. (Something else changed too. Can you spot it? I will come back to it.)

These are the settings I used in my notebook:

- **An example prompt.** I gave Whisper a short text full of fillers ("Ummm, ehhh, eee, kayak, gitu..."). The decoder continues in the style it is given.
- **No suppressed tokens.** Whisper normally blocks a list of symbols and non-speech tokens. I emptied that list.
- **No memory of the previous window**, so it would not smooth one part to match the last.
- **Raw audio.** No noise removal and no cutting of silence. Cleaning the sound would erase the evidence.

They are not equally important. When I emptied the token list but left out the prompt, every "eee" was still missing. **The example prompt did the real work.**

I also fixed the language to Indonesian. With automatic detection, a sentence with a few English terms could come out entirely in English.

## Building it into an app

A notebook proves an idea. I still had to make it work on a Mac, without sending anyone's voice to a server. I built my part as its own macOS app, **STT Interview AI**, with open slots where Surya's questions and Nico's interviewer could plug in.

<figure class="my-8">
  <img src="/projects/interview-ai/pipeline-light.png" alt="The app pipeline: record, convert to 16 kilohertz mono, transcribe with Whisper large-v3, then voice analysis, filler detector, term correction and timing, ending in a transcript, timings and five speech scores" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/pipeline-dark.png" alt="The app pipeline: record, convert to 16 kilohertz mono, transcribe with Whisper large-v3, then voice analysis, filler detector, term correction and timing, ending in a transcript, timings and five speech scores" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">What happens after you stop recording. The sound itself and the transcript take different paths, then meet at the end.</figcaption>
</figure>

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Tool | What I used it for |
|---|---|
| Python, librosa, matplotlib | Taking audio apart and drawing it |
| openai-whisper, faster-whisper, MLX | Testing Whisper in different forms |
| Swift, SwiftUI | The macOS app |
| AVAudioEngine | Recording, and converting to 16 kHz with one channel |
| WhisperKit [6], Core ML | Running Whisper large-v3 on the Mac itself |
| My own Swift code | Filler detection, term correction, pitch and volume, scoring |

</div>

The core of the transcription settings is short:

```swift
options.task = .transcribe
options.language = "id"           // stay in Indonesian
options.detectLanguage = false
options.usePrefillPrompt = true   // actually send the language to the decoder
options.temperature = 0.0         // same audio, same answer
options.wordTimestamps = true     // when each word starts and ends
options.suppressBlank = false
options.supressTokens = []        // do not block any token
```

(Yes, `supressTokens` is spelled with one "p". That is how the library spells it.)

One thing did **not** survive the move. The example prompt that worked in Python pulled the output toward English inside WhisperKit, and the transcript became a mess, so it is turned off in the app. The other settings stayed. Given the test above, the app version probably misses many "eee" sounds that the notebook catches, so this is the first thing I want to fix.

### Every word gets a time

<figure class="my-8">
  <img src="/projects/interview-ai/word-timing-light.png" alt="Twelve words shown as bars on a timeline under the waveform, each with a confidence score. A 1.2 second pause follows gitu and a 0.5 second pause follows user. The two eee fillers are gold" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/word-timing-dark.png" alt="Twelve words shown as bars on a timeline under the waveform, each with a confidence score. A 1.2 second pause follows gitu and a 0.5 second pause follows user. The two eee fillers are gold" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Each bar is one word, with the confidence Whisper gave it. The shaded areas are pauses: one long, one short. In this example the times are exact, because I built the clip myself. In the app, Whisper estimates them.</figcaption>
</figure>

Once every word has a start, an end, and a confidence, simple arithmetic can say a lot:

- **Speed**: words per minute.
- **Pauses**: gaps of more than 0.3 seconds between words.
- **Clarity**: how confident the model was, as a rough stand-in for clear pronunciation.

Then a **filler detector** looks for three things: words from an Indonesian and English list ("kayak", "gitu", "like"), stretched sounds ("ummmm", "ehhh"), and phrases ("you know", "apa ya").

### Is it Jason, or JSON?

My favorite small problem, and the reason for the script. Look at the two transcripts again. With the default settings, Jason explains a "JSON file". With the filler prompt, the "eee" came back, but now he explains a "Jason File".

Both words sound the same, so the model has to guess, and a small change can flip the guess. My prompt sounds like casual chat, which may have pulled it toward the name. The same script in another computer voice became "Jason" even with the default settings.

My next idea was to put tech terms into the prompt, next to the fillers. It worked, a little too well:

<figure class="my-8">
  <img src="/projects/interview-ai/jason-or-json-light.png" alt="Four settings compared. Default gets the name and JSON right but keeps none of the five eee sounds. With only fillers in the prompt, all eee are kept but JSON becomes Jason. With tech terms, JSON is right but the name becomes JSON. With my rules, only the last JSON is still wrong" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/jason-or-json-dark.png" alt="Four settings compared. Default gets the name and JSON right but keeps none of the five eee sounds. With only fillers in the prompt, all eee are kept but JSON becomes Jason. With tech terms, JSON is right but the name becomes JSON. With my rules, only the last JSON is still wrong" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Real output for three moments in the clip, plus how many "eee" survived. No row is perfect.</figcaption>
</figure>

Now the candidate introduces himself as "nama saya JSON" (my name is JSON). Imagine reading that in your interview feedback.

So I kept the filler prompt, left the name alone, and fixed the words **after** transcription, with a rule that looks at the next word:

- "Jason" followed by a technical word, such as "file", "format", or "data", becomes **JSON**.
- Anything else stays **Jason**.

This saves the name and corrects "JSON file" both times. It still misses "Jadi, Jason itu", because "itu" (that) is not a technical word. A person would understand it from the whole sentence. My rule only sees one word ahead.

Rules are easy to understand and easy to fix, but they only know what you remembered to write down.

### The result

<figure class="my-8">
  <img src="/projects/interview-ai/result-light.png" alt="A speech score of 79.4 with 100 words per minute and 18 fillers in 50 words. Delivery 100, fluency 36.9, clarity 96.8, paralinguistic 77.9, interview quality 88.5" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/result-dark.png" alt="A speech score of 79.4 with 100 words per minute and 18 fillers in 50 words. Delivery 100, fluency 36.9, clarity 96.8, paralinguistic 77.9, interview quality 88.5" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">An illustration of the result for this clip, calculated with the same rules and formulas as the app.</figcaption>
</figure>

The five scores combine what you said with how you said it. Fluency is low, as it should be: our Jason hesitates a lot. The filler count is also a bit strict, because it includes everyday words such as "ini" (this) and "itu" (that).

### Scoring how you say it

The **paralinguistic** score never looks at the words. It listens to two things in the sound itself, volume and pitch, and adds the long pauses. This topic deserves a post of its own, so here is only the short version.

<figure class="my-8">
  <img src="/projects/interview-ai/voice-lines-light.png" alt="Volume and pitch over the 30 second clip. Two long pauses of 1.2 seconds are highlighted, and five eee sounds are marked in gold" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/voice-lines-dark.png" alt="Volume and pitch over the 30 second clip. Two long pauses of 1.2 seconds are highlighted, and five eee sounds are marked in gold" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Volume and pitch across the whole clip. Gray areas are short pauses, gold areas are long ones.</figcaption>
</figure>

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Part | What it asks | How it is calculated | This clip |
|---|---|---|---|
| Vocal energy | Is the volume steady? Big jumps can sound nervous | Average volume compared with how much it changes [7] | 66 |
| Pitch variation | Is the voice lively, or flat? | Highest when pitch spreads about 4 semitones around the speaker's own middle. Too flat or too wild both lose points [8] | 90 |
| Speaking confidence | Does it sound sure? | Half steady volume, half how few of the pauses are long [9] | 74 |
| Engagement | Does it sound interesting? | 60% pitch variation, 40% steady volume [8, 10] | 81 |

</div>

(A semitone is one step on a piano, counting the black keys. I measure from each speaker's own middle pitch, so a deep voice and a high voice are treated the same way.)

The final score is 30% vocal energy, 30% pitch variation, 20% confidence, and 20% engagement, which gives **77.9** here.

The papers in the table tell us *what* is worth measuring. The exact formulas, the 4 semitones, and the percentages are my own starting points. Speaking confidence is the most uncertain of the four: a voice can hint at confidence, but it cannot prove it. A microphone that moves closer and farther away can also change the volume score.

Please read these scores as feedback, not as a verdict. I based the ideas on research about fluency and speech, but I chose the formulas and weights myself, and they have not been tested against human interviewers.

## Choosing a model

Whisper was not the only option. I tried several models on the same Indonesian recording, and it taught me to check the language list before anything else:

- **SenseVoice-Small** was extremely fast. It also does not officially support Indonesian. On my Indonesian test, it returned almost nothing.
- **wav2vec2**, in a version trained for Indonesian, was fast too, but it spelled things by sound, so English words became hard to recognize.
- **CrisperWhisper** is made for keeping fillers, which sounded ideal. It focuses on English and German, though, and it crashed on my setup.
- **Qwen3-ASR** supports Indonesian. I never got it to run, because its software requirements clashed with the others.
- **Whisper large-v3** handled the mix of Indonesian and English, and gave me timestamps and confidence.

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Model | Indonesian | Keeps fillers | Time for each word | Confidence for each word | In my test |
|---|---|---|---|---|---|
| **Whisper large-v3** | Yes | With an example prompt | Yes | Yes | **Chosen** |
| wav2vec2 (Indonesian) | Yes | Partly | Partly | Partly | Ran, but struggled with English words |
| SenseVoice-Small | No | No | Partly | No | Ran, almost no usable text |
| CrisperWhisper | No | Yes | Yes | Yes | Crashed |
| Qwen3-ASR 0.6B | Yes | No | Partly | Partly | Did not run |

</div>

So Whisper did not win a perfect contest. Two of the five never finished the race. It was the one that worked, in my language, with the details I needed.

### Did I fine-tune it?

No. The final model is **Whisper large-v3 as OpenAI released it**. Fine-tuning means training a model further on your own examples, and for this project the cost was higher than the gain:

- **Data.** I would need many hours of Indonesian interview answers, with every "eee" written down by hand. I did not have that, and recording people needs their permission.
- **Hardware.** Training a model with 1.55 billion parameters needs far more memory and computing power than running it. My Mac was already busy just transcribing.
- **Time.** We had a few weeks, and I was still learning what a spectrogram was.
- **Risk.** With too little data, a model can get better at one thing and worse at others, such as mixing Indonesian with English.

So I changed what goes **around** the model instead: the prompt and settings before it, the correction rules and filler detector after it. That is light, easy to change, and needs no training. The trade-off is that the model itself never learns. It will write "Jason file" again tomorrow, and my rules have to catch it every time.

If I had the data, I would start with a smaller Whisper and train only a small part of it.

### The same model, at very different speeds

Speed is measured as **real-time factor** (RTF): processing time divided by audio length. Below 1.0 means faster than the speech itself.

<figure class="my-8">
  <img src="/projects/interview-ai/speed-light.png" alt="Real-time factor. Whisper large-v3 with openai-whisper on CPU 1.26, large-v3 with faster-whisper on CPU 0.58, large-v3-turbo with faster-whisper on CPU 0.78, large-v3-turbo with MLX on the Apple GPU 0.05" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/speed-dark.png" alt="Real-time factor. Whisper large-v3 with openai-whisper on CPU 1.26, large-v3 with faster-whisper on CPU 0.58, large-v3-turbo with faster-whisper on CPU 0.78, large-v3-turbo with MLX on the Apple GPU 0.05" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Speed on my Mac, shorter is better. The top two and the bottom two used different clips, so compare within each pair.</figcaption>
</figure>

Look at the bottom pair. Same model, same 15-second clip: 11.6 seconds in one version, 0.7 in the other. **Speed belongs to the model and the machine together.** The turbo model has only 4 decoder layers instead of 32 [11], so it is the first thing I would try next in the app.

## What I got wrong along the way

**I graded the models with the wrong answer key.** The usual accuracy measure is word error rate (WER): how many words are wrong, missing, or extra, compared with a reference text. In an older test, my notebook said 51% for Whisper large-v3, which sounds terrible. While preparing this post, I found out why. The reference text belonged to a longer, 58-second recording, but the models had only heard the 40-second one. They were losing points for sentences that were never in the audio. With a matching reference, the error was 30%.

The new clip does not have this problem. I wrote the script, so I know every word:

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Whisper large-v3 with | Errors in 50 words | What went wrong |
|---|---|---|
| Default settings | 6 | Five missing "eee", one spelling |
| Fillers in the prompt | 4 | Three "Jason" for JSON, one spelling |
| Fillers and tech terms in the prompt | 2 | The candidate's name, one spelling |

</div>

The last row has the fewest errors, and it is the one that calls a person JSON. **An error rate counts mistakes. It does not know which ones hurt.** This is also one short clip with a computer voice, so it is a check, not a benchmark.

**The model got stuck, and my scores believed it.** In that same 58-second recording, Whisper repeated the same phrase over and over, right at the edge of its first 30-second window:

<figure class="my-8">
  <img src="/projects/interview-ai/repeat-loop-light.png" alt="A row of words on a timeline. At the 30 second mark, the words datanya itu are stacked three times on the same moment" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/interview-ai/repeat-loop-dark.png" alt="A row of words on a timeline. At the 30 second mark, the words datanya itu are stacked three times on the same moment" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">An illustration with made-up words. The repeated ones are all stacked on a single moment, the end of the window.</figcaption>
</figure>

Thirty-five of the 160 words were invented. Their average confidence was 0.95, so the model was *very* sure. They pushed the speaking speed from about 130 words per minute to 166, and my app would have told that person to slow down. This is a known weakness: a 2024 study found that Whisper sometimes makes up text, more often in speech with long pauses [12]. The clue was in the timestamps. Every invented word lasted exactly zero seconds. A simple filter could catch that, and it is the next thing I want to add.

**Some pauses are hiding inside words.** In my example the word times are exact, but Whisper has to estimate them. In one older recording, it stretched a word over about half a second of silence. For that recording, my pause counter found one pause, while a simple check of the loudness found around eight. Timestamps are good for finding words, and less good for measuring silence. Next time I would measure silence from the sound itself.

**I listened to the wrong model.** For a while, my app kept answering in English. The code searched for a model with "large-v3" in its name and picked up "distil-large-v3", a smaller version made for English. One careless text match, and a lot of confusion.

## What I am taking with me

- **Look at the data, even when it is sound.** The spectrogram did more for my understanding than any definition.
- **The default is somebody's decision.** Whisper's tidy transcript is right for many people. It was wrong for us.
- **High confidence is not the same as being right.** Thirty-five invented words taught me that.
- **Check the answer key too**, not only the answers.

At the start I said that our team was decided for us. With art and board games, the shared interest did some of the work: there was always something to talk about. Here, we had to build that part ourselves. What we had in common was the work itself: each of us owned a piece that the other two needed. A shared hobby is a lovely way to start a team. It turns out that a shared problem works too. And audio? I used to have no picture of it at all. Now, when someone says "eee" in the middle of a sentence, I can almost see it: a long, flat, steady line, while they look for the next word.

## References

1. Hansen, M., & contributors. *Piper: A fast, local neural text to speech system* [Computer software], Indonesian voice "news_tts", used through sherpa-onnx. [github.com/k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)
2. Stevens, S. S., Volkmann, J., & Newman, E. B. (1937). A scale for the measurement of the psychological magnitude pitch. *The Journal of the Acoustical Society of America, 8*(3), 185-190. [doi:10.1121/1.1915893](https://doi.org/10.1121/1.1915893)
3. Radford, A., Kim, J. W., Xu, T., Brockman, G., McLeavey, C., & Sutskever, I. (2023). Robust speech recognition via large-scale weak supervision. In *Proceedings of the 40th International Conference on Machine Learning* (PMLR 202, pp. 28492-28518). [PMLR](https://proceedings.mlr.press/v202/radford23a.html)
4. OpenAI. (2023). *Whisper large-v3* [Model card]. Hugging Face. [openai/whisper-large-v3](https://huggingface.co/openai/whisper-large-v3)
5. Clark, H. H., & Fox Tree, J. E. (2002). Using uh and um in spontaneous speaking. *Cognition, 84*(1), 73-111. [doi:10.1016/S0010-0277(02)00017-3](https://doi.org/10.1016/S0010-0277%2802%2900017-3)
6. Orhon, A., Okan, A., Durmus, B., Nagengast, Z., & Pacheco, E. (2025). *WhisperKit: On-device real-time ASR with billion-scale transformers*. [arXiv:2507.10860](https://arxiv.org/abs/2507.10860)
7. Eyben, F., Scherer, K. R., Schuller, B. W., et al. (2016). The Geneva Minimalistic Acoustic Parameter Set (GeMAPS) for voice research and affective computing. *IEEE Transactions on Affective Computing, 7*(2), 190-202.
8. Hincks, R. (2005). Measuring liveliness in presentation speech. In *Proceedings of Interspeech 2005*. [ISCA Archive](https://www.isca-archive.org/interspeech_2005/hincks05_interspeech.html)
9. Jiang, X., & Pell, M. D. (2017). The sound of confidence and doubt. *Speech Communication, 88*, 106-126.
10. Rosenberg, A., & Hirschberg, J. (2009). Charisma perception from text and speech. *Speech Communication, 51*(7), 640-655.
11. OpenAI. (2024). *Whisper large-v3-turbo* [Model card]. Hugging Face. [openai/whisper-large-v3-turbo](https://huggingface.co/openai/whisper-large-v3-turbo)
12. Koenecke, A., Choi, A. S. G., Mei, K. X., Schellmann, H., & Sloane, M. (2024). Careless Whisper: Speech-to-text hallucination harms. In *Proceedings of the 2024 ACM Conference on Fairness, Accountability, and Transparency (FAccT)*. [doi:10.1145/3630106.3658996](https://doi.org/10.1145/3630106.3658996)
