---
title: "Giving Anxiety a Number: An On-Device Anxiety Predictor for iPhone"
description: How 11,000 rows of lifestyle data became a small model that runs on an iPhone, explains its own answers, and never sends your data anywhere.
tags:
  - Machine Learning
  - iOS
  - SwiftUI
  - CoreML
  - XGBoost
  - Human-Centered AI
date: 2026-04-01
link: https://anarusdiati.github.io/projects/anxiety-predictor/app/
featured: true
---

## Overview

Have you ever felt anxious in a crowded place, even when nothing was actually wrong? Cold hands, a heartbeat that feels a little too loud, and a quiet certainty that something is about to go badly.

Almost everyone has been there. Usually the feeling passes. But when it keeps showing up, gets in the way of work, sleep, or friendships, and stays for months, it can become something clinical, such as an anxiety disorder [1]. That is the point where talking to a professional really matters.

What struck me is how easy it is to miss the early signs. We rarely stop and ask ourselves how we are doing, and most tools that do ask are questionnaires we fill in once and forget. So I wondered: **what if a phone could gently notice the everyday habits that tend to come with anxiety, and show them back to you?**

That question became **Anxiety Predictor**, the first project I built at the Apple Developer Institute for AIML. You answer 16 questions about the last 24 hours (sleep, stress, caffeine, activity, and a few others), and the app estimates an anxiety score from 1 to 10, explains which of your answers mattered most, and suggests small things to try.

Two promises shaped every decision:

- **It is not a diagnosis.** It is a tool for self-awareness and learning, not a clinical screening and not a replacement for a mental health professional.
- **Your answers never leave your device.** A topic this personal should not need a server. The model runs 100% on the phone, with no account and no API call.

You can [try the web version](https://anarusdiati.github.io/projects/anxiety-predictor/app/) right now. It runs entirely in your browser, the same way the iPhone app runs entirely on the phone.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/pipeline-light.png" alt="Eight steps in two lanes. On the laptop in Python: survey data, clean up, train, convert and check. On the phone in Swift: you answer, same clean up, predict, explain." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/pipeline-dark.png" alt="Eight steps in two lanes. On the laptop in Python: survey data, clean up, train, convert and check. On the phone in Swift: you answer, same clean up, predict, explain." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The whole project in one picture. The top half happens once, on my laptop. The bottom half happens every time someone uses the app.</figcaption>
</figure>

The rest of this post follows that picture from left to right: what the data looks like, what it taught me, how the model was chosen, and how a Python model ended up explaining itself inside a Swift app.

## Meet the data: 11,000 people and their last 24 hours

Everything starts with one spreadsheet, the [Social Anxiety Dataset on Kaggle](https://www.kaggle.com/datasets/natezhang123/social-anxiety-dataset) [2]. Each of its 11,000 rows describes one person: their age, gender, and job; how long they slept and how much caffeine and alcohol they had; how active they were; whether they smoke; whether anxiety runs in their family; their stress level, heart rate, breathing rate, and sweating; whether they felt dizzy, take medication, or see a therapist; whether something big happened in their life recently; how well they eat. And finally, the number we want to predict: **anxiety level, from 1 to 10.**

One honest note before going further. This is a **synthetic dataset**, built for research and learning. The rows are generated, not collected from real patients. That makes it safe to share and great for building a prototype, but it also means everything the model learns is a pattern in this data, not a medical fact about you or me. I will come back to this at the end.

The file arrived in good shape: no missing values, no duplicate rows. So instead of spending days on cleaning, I could spend that time on the more interesting part: understanding what is inside.

## What the data told me

### Most people sit between 2 and 5

The first thing I looked at was the anxiety level itself.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/eda-target-light.png" alt="Bar chart of people per anxiety level: 1,039 at level 1, 1,756 at 2, 2,407 at 3, 2,416 at 4, 1,629 at 5, 616 at 6, 123 at 7, 363 at 8, 329 at 9, 322 at 10" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/eda-target-dark.png" alt="Bar chart of people per anxiety level: 1,039 at level 1, 1,756 at 2, 2,407 at 3, 2,416 at 4, 1,629 at 5, 616 at 6, 123 at 7, 363 at 8, 329 at 9, 322 at 10" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">How anxiety levels are spread across the 11,000 people. The colors match the three ranges the app uses.</figcaption>
</figure>

In the first version of this post I called this distribution "relatively balanced". Looking at it again, that was not right. Almost half the people are in the low range, and only 9% reach 8 or higher. There is also a strange dip at level 7, with only 123 people, while 8, 9, and 10 each have over 300.

Why does this matter? A model learns most from what it sees most. With so many people between 2 and 5, it will become very good in the middle and less sure at the edges. Keep that in mind, because we will see exactly this later.

### Two dials move the needle the most

Next, I grouped people by their answers and looked at the average anxiety level in each group. Two answers stood out immediately.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/eda-stress-sleep-light.png" alt="Two bar charts. Average anxiety rises from 1.9 at stress 1 to 5.9 at stress 10, with a jump between 7 and 8. Average anxiety falls from 8.4 for people sleeping 4 hours or less to 2.7 for people sleeping over 9 hours." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/eda-stress-sleep-dark.png" alt="Two bar charts. Average anxiety rises from 1.9 at stress 1 to 5.9 at stress 10, with a jump between 7 and 8. Average anxiety falls from 8.4 for people sleeping 4 hours or less to 2.7 for people sleeping over 9 hours." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Average anxiety level by self-rated stress (left) and by hours of sleep (right).</figcaption>
</figure>

**Stress** climbs steadily, then jumps: going from 7 to 8 adds about 1.4 points, more than any other single step.

**Sleep** works the other way, and its shape is just as interesting. Between 6 and 9 hours the line is almost flat. Below 5 hours it shoots up: the 256 people who slept 4 hours or less average 8.4 out of 10.

Think about the last time you slept less than five hours. How did the next day feel? Were you more on edge, more easily rattled by small things? This data says you were probably not imagining it.

These shapes also told me something about the model I would need. A straight line cannot draw a curve that is flat for a while and then suddenly takes off. Keep that in mind for the model section.

### Stress and sleep pull the hardest, in opposite directions

To see all the numbers at once, I measured how strongly each one moves together with anxiety. This is called correlation: +1 means "they always rise together", -1 means "one rises while the other falls", and 0 means "no clear link".

<figure class="my-8">
  <img src="/projects/anxiety-predictor/eda-correlation-light.png" alt="Correlation with anxiety: stress +0.67, therapy sessions +0.52, caffeine +0.35, heart rate +0.19, sweating +0.16, breathing rate +0.16, alcohol +0.10, age -0.07, diet quality -0.22, physical activity -0.24, sleep hours -0.49" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/eda-correlation-dark.png" alt="Correlation with anxiety: stress +0.67, therapy sessions +0.52, caffeine +0.35, heart rate +0.19, sweating +0.16, breathing rate +0.16, alcohol +0.10, age -0.07, diet quality -0.22, physical activity -0.24, sleep hours -0.49" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">How each numeric answer moves together with anxiety (Pearson correlation).</figcaption>
</figure>

There is one result here that I find genuinely important: **therapy sessions** sit second from the top. Read naively, that would mean "more therapy, more anxiety", which is obviously not the lesson. The more likely story runs the other way: people who struggle more are more likely to seek help. Correlation tells us that two things move together, never which one causes the other. This is worth remembering any time a chart seems to give advice.

A few other things I checked:

- **Yes / No answers** all point the same way, but gently. People with a family history of anxiety average 4.3 against 3.5 without it. Smoking, dizziness, medication, and a recent major life event each add about 0.2 to 0.4 points.
- **Gender** makes no difference at all here: female, male, and other all average 3.93 (well, 3.92 for "other"). **Occupation** varies only a little, from 3.75 for teachers to 4.21 for lawyers.
- No column was nearly constant, and no two answers were so similar that one made the other useless. So every answer had a chance to be useful.

## From survey answers to 16 clean features

Raw answers are not quite ready for a model. Some are words ("Yes", "No"), some are counted per week while others are per day, and some are answers the app never asks for. The function that fixes this is called `preprocess()`, and each of its rules exists for a reason.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/preprocessing-light.png" alt="Diagram turning 18 survey answers into 16 model features: 8 numbers kept, 5 Yes/No answers turned into 1 or 0, therapy sessions grouped into 4 levels, weekly activity and alcohol divided by 7, gender and occupation removed" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/preprocessing-dark.png" alt="Diagram turning 18 survey answers into 16 model features: 8 numbers kept, 5 Yes/No answers turned into 1 or 0, therapy sessions grouped into 4 levels, weekly activity and alcohol divided by 7, gender and occupation removed" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">What happens to each of the 18 answers before the model sees them.</figcaption>
</figure>

- **Yes / No becomes 1 / 0, strictly.** If a value shows up that is not clearly yes or no, the script stops and names the bad value. Quietly turning a strange value into "missing" is one of the easiest ways to let a model learn from garbage without anyone noticing.
- **Therapy sessions are grouped into four levels**: none, 1 to 2, 3 to 6, and 7 or more per month. Going once or twice a month is not meaningfully different, so the app asks for a simple count and the model sees the level.
- **Weekly numbers become daily numbers.** Activity and alcohol were recorded per week, everything else per day. Dividing by 7 keeps every answer on the same time scale.
- **Gender and occupation are removed.** The app never asks for them, and the analysis above showed they barely matter here. My rule was simple: if the app does not collect it, the model does not get to rely on it.

What comes out is always the same **16 features, in the same order**. That list became the most important contract in the whole project, for reasons you will see soon.

## Choosing a model

The task is **regression**: predicting a number on a scale, not choosing a category. Before reaching for anything fancy, I wanted to know what "good" even means here, so I tested a few options on the same split, with the baselines built in scikit-learn [3]: 80% of the people for training, and 20% (2,200 people) kept aside for testing.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/model-comparison-light.png" alt="Typical error (RMSE) on the test set: always guess the average 2.15, linear regression 1.16, gradient boosting 1.03, random forest 1.02, XGBoost tuned with Optuna 1.00" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/model-comparison-dark.png" alt="Typical error (RMSE) on the test set: always guess the average 2.15, linear regression 1.16, gradient boosting 1.03, random forest 1.02, XGBoost tuned with Optuna 1.00" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Typical error of each approach on 2,200 people the models never saw. Lower is better.</figcaption>
</figure>

The first bar is the lazy baseline: always guess the average, about 3.9. It is off by more than 2 points on a typical person. A straight line (linear regression) halves that error. The tree models do clearly better again.

Why trees? Remember the sleep chart: flat for a while, then a sharp jump. A tree model learns by asking yes/no questions, such as "slept less than 5 hours?" and "stress above 7?", so it can draw exactly that kind of step. It also picks up combinations naturally, like short sleep **and** high stress together, which matters for something as tangled as anxiety. Rarely is it just one thing, right?

Random forest, gradient boosting, and **XGBoost** [4] ended up within 0.03 of each other. I chose XGBoost because it was slightly ahead, it is fast, and, importantly for an app, it has a well-supported path to Core ML.

### Letting Optuna pick the settings

XGBoost has many knobs: how many trees to build, how deep each one can go, how big a step each new tree takes. Instead of guessing, I used **Optuna** [5], a tool that tries many combinations, learns from each attempt, and spends more time around the promising ones. These are the settings it found:

```python
XGB_PARAMS = dict(
    n_estimators=496,                         # 496 small trees
    max_depth=5,                              # each asks at most 5 questions
    learning_rate=0.010623259840802923,       # small, careful steps
    subsample=0.7053046396574802,             # each tree sees ~70% of the people
    colsample_bytree=0.9530694337086799,      # and ~95% of the features
    random_state=42,
    objective="reg:squarederror",
    tree_method="hist",
)
```

No human writes `0.010623259840802923` by hand. Those long decimals are Optuna's fingerprint.

## How good is it, really?

On the 2,200 test people, the model behind the live demo scores:

- **RMSE 1.00**: a typical prediction is about 1 point away from the true level, on a scale of 1 to 10.
- **MAE 0.81**: on average, the gap is a little under 1 point.
- **R² 0.78**: the model explains about 78% of the differences in anxiety between people. The other 22% is something it cannot see.
- **66% within one point**, and **80% in the same range** (low, medium, or high) as the true level.

(The iPhone build uses an earlier training of the same model, with RMSE 1.02, MAE 0.82, and R² 0.77. More on why the two differ in a moment.)

Averages are tidy, though, and people are not. So I split the error by how anxious people actually were.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/error-by-range-light.png" alt="Average prediction minus actual level by actual range: +0.56 for levels 1 to 3, -0.39 for 4 to 5, -1.39 for 6 to 7, -0.13 for 8 to 10" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/error-by-range-dark.png" alt="Average prediction minus actual level by actual range: +0.56 for levels 1 to 3, -0.39 for 4 to 5, -1.39 for 6 to 7, -0.13 for 8 to 10" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Where the model guesses too high (above zero) or too low (below zero).</figcaption>
</figure>

Here is the pattern I warned about earlier. The model nudges very calm people up a little and nudges people in the middle down. It is weakest for people who really sit at **6 to 7**, whom it underestimates by about 1.4 points. That is also the thinnest part of the data: only 138 such people in the test set, partly because of that strange dip at level 7.

For an app like this, that is the kind of weakness worth saying out loud. A score of 4 or 5 might really be a 6, so the app treats the result as a conversation starter, never as a verdict.

## What the model listens to

XGBoost can report how much each feature contributed to its decisions overall. This is called **feature importance**. I trained the model twice over the life of this project: once for the iPhone app, and later again when I exported it for the web demo. Same data, same settings. Here is what both runs said:

<figure class="my-8">
  <img src="/projects/anxiety-predictor/importance-light.png" alt="Feature importance in two trainings. Stress 56.6% and 54.3%, sleep 24.3% and 15.3%, therapy 8.7% and 12.2%, caffeine 4.3% and 2.5%, diet quality 1.6% and 4.2%, physical activity 1.3% and 1.5%" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/importance-dark.png" alt="Feature importance in two trainings. Stress 56.6% and 54.3%, sleep 24.3% and 15.3%, therapy 8.7% and 12.2%, caffeine 4.3% and 2.5%, diet quality 1.6% and 4.2%, physical activity 1.3% and 1.5%" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The six most important features in two trainings on the same data. The other ten share what is left.</figcaption>
</figure>

**Stress** leads both times with more than half of the decisions. The rest of the list is less stable. In the iPhone model, sleep takes 24%. In the retrained web model, it drops to 15%, and therapy picks up the difference.

I did not expect that at first. It turns out that when two features carry overlapping information (people who sleep badly also tend to be stressed and in therapy here), the trees can lean on either one, and small changes, like a different library version, shift the credit between them. Accuracy barely changed. The story told by the importance chart did.

So my takeaway is: **feature importance is a useful hint, not a law of nature.** Stress clearly matters most in this data. Whether sleep deserves 15% or 24% is not something I would build a strong claim on.

## From Python to an iPhone

A trained model inside a Python notebook does not help anyone holding a phone. Getting it there took two steps, and each came with its own way to fail quietly.

### Step 1: convert, then do not trust it yet

Apple's `coremltools` [6] turns the XGBoost model into a Core ML [7] file, `AnxietyPrediction.mlmodel`, which is under 1 MB:

```python
coreml_model = ct.converters.xgboost.convert(
    model,
    feature_names=FEATURES,
    target=TARGET_COL,
    mode="regressor",
    force_32bit_float=True,
)
```

But "the conversion finished without errors" is not the same as "the conversion is correct". So the script immediately loads the new file, sends the same test person through both the original model and the Core ML version, and prints both answers side by side. If they ever disagree, I want to find out in my terminal, not from a confused user.

### Step 2: teach Swift to clean data exactly like Python

This was the part that taught me the most. The model expects the 16 features in exactly the shape `preprocess()` produced in Python. On the phone there is no Python, so the same rules had to be rewritten in Swift, in `FeatureEngineer.swift`: the therapy levels, the weekly-to-daily math, the Yes / No encoding, the order.

Here is the scary part. If the Python side and the Swift side ever drift apart, **nothing crashes**. No error appears. The app just starts giving slightly wrong answers, and you might not notice for weeks.

I know this because it happened. My first training script was built around 20 features: the 16 you know, plus 4 extra ones I had engineered. Meanwhile the app's form had already been built with 16 questions. The two halves of the same project grew apart, and I only discovered it when I tried to connect them. That old script is still in the repository (`train_model.py`), and today it does exactly one thing: stop and point you to the correct script.

After that, I added two test suites that check each other: `test_pipeline.py` on the Python side and `FeatureEngineerTests.swift` on the iOS side. Same inputs, same expected outputs. If one side changes without the other, the tests fail loudly. The rule in the README is now strict: change a feature, update Python, Swift, and the form, retrain, and both test suites must pass before anything is committed.

It slowed me down sometimes. It is also the reason I trust the app.

## Explaining a prediction without SHAP

A bare number is not very helpful. If an app tells you "4.7 out of 10", your next question is probably "why?", and you deserve an answer.

The most popular tool for answering "why" in machine learning is **SHAP** [8]. It is excellent, but too heavy to run on a phone, and Core ML has no built-in support for it. So I built a lighter alternative with one simple formula:

```plain
weight = global importance × your intensity
```

- **Global importance** is the same for everyone. It comes from the importance chart above.
- **Intensity** is personal. It is a number between 0 and 1 that says how worrying your own value is for that feature, based on simple rules. Here is the rule for sleep:

```swift
case .sleepHours:
    if value < 4  { return 1.0 }               // very short sleep: full intensity
    if value < 7  { return (7 - value) / 3 }   // the closer to 7 hours, the lower
    if value <= 9 { return 0 }                 // 7 to 9 hours: not a concern
    return min((value - 9) / 5, 0.6)           // a lot of oversleeping counts a little
```

To see why this matters, meet two example people. **Alice** is 24, slept 3.5 hours, and rates her stress at 4. **John** is 31, slept a solid 8 hours, and rates his stress at 7. I entered both into the live demo, and both got exactly the same score: **3.2, low**.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/explain-light.png" alt="Alice: sleep weight 0.153 is her top factor, stress 0.078, therapy 0.037. John: stress weight 0.310 is his top factor, therapy 0.037, sleep 0. Both scored 3.2." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/explain-dark.png" alt="Alice: sleep weight 0.153 is her top factor, stress 0.078, therapy 0.037. John: stress weight 0.310 is his top factor, therapy 0.037, sleep 0. Both scored 3.2." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The formula applied to Alice and John, using the importance values of the web demo model.</figcaption>
</figure>

Sleep matters less than stress overall, but Alice's sleep is so short that it becomes her top factor. For John, sleep drops out completely, because 8 hours is in the healthy range. Same score, two different stories, and the app shows each of them their own.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/app-same-score-light.png" alt="Two result screens from the web demo, both showing 3.2 low. Alice's top factor is sleep at 3.5 hours per night. John's top factor is stress at 7 out of 10." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/app-same-score-dark.png" alt="Two result screens from the web demo, both showing 3.2 low. Alice's top factor is sleep at 3.5 hours per night. John's top factor is stress at 7 out of 10." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The real result screens for Alice and John.</figcaption>
</figure>

Which one sounds more like your week, Alice's or John's? I think most of us have been both at different times.

To be clear about what this is: the intensity rules are simple, hand-written heuristics, not clinical thresholds, and the weights describe the explanation, not the model's exact internal math. It is an honest, lightweight approximation that fits on a phone and speaks in plain language.

## The app

The iOS app is built with SwiftUI using the MVVM pattern. There are four parts:

- **Assess**: a form with 16 inputs in four groups: about you, lifestyle, mental-health history, and how you feel right now.
- **Result**: a color-coded score gauge, a short written explanation, the ranked factor bars, and recommendation cards that mention your actual numbers ("You're averaging 3.5 h/night..."), not generic advice.
- **History**: past results saved as a small JSON file on the device, so you can see how things change.
- **About**: what the app is and is not.

The web version is a faithful port. The same model is exported to ONNX and runs in your browser with ONNX Runtime Web [9], and the explanation and recommendation logic is ported line by line from Swift. Nothing is uploaded there either.

<figure class="my-8">
  <img src="/projects/anxiety-predictor/app-tour-light.png" alt="Three phone screens of the web app in light mode: the assessment form, the result with a 3.2 score gauge, and the top factors with recommendations" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/anxiety-predictor/app-tour-dark.png" alt="Three phone screens of the web app in dark mode: the assessment form, the result with a 3.2 score gauge, and the top factors with recommendations" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The app follows your device's light or dark mode. Tap the moon icon at the top of this page and this picture switches too.</figcaption>
</figure>

## Tech stack

- **Training and data**: Python, pandas, XGBoost, Optuna, coremltools
- **iOS app**: Swift, SwiftUI, Core ML, MVVM, XcodeGen
- **Web demo**: JavaScript, ONNX Runtime Web, no backend
- **Testing**: XCTest on the Swift side and plain Python contract tests (`test_pipeline.py`), kept in sync with `FeatureEngineerTests.swift`

## Limitations

- **The data is synthetic.** It shows patterns that look like real life, but it was not collected from real people. A model trained on it can teach and inspire, but should not be trusted for decisions about anyone's health.
- **It leans toward the middle.** People who really sit at 6 to 7 are underestimated by about 1.4 points on average.
- **It is a snapshot.** One assessment describes one day. Anxiety moves over weeks and months, and the app does not track trends yet.
- **Correlation, not cause.** The therapy result is the clearest example: the model links therapy with higher anxiety because people who struggle seek help, not because therapy hurts.
- **Answers are self-reported.** Sleep, stress, and heart rate are typed in by hand. A natural next step is reading them from Apple Health, so the app can notice changes without asking.

## What I am taking with me

- **Look at the data before trusting its description, including my own.** I once wrote that the target was balanced. A single chart showed it was not, and that chart explained where the model would struggle.
- **A model that lives in two languages needs a contract.** The real danger was never a few points of accuracy. It was Python and Swift quietly disagreeing.
- **Explanations matter as much as scores,** especially for something personal. Two people with the same number deserve to hear different reasons.
- **Feature importance is a hint, not a fact.** Retrain, and the story can shift while the accuracy stays the same.
- **Privacy can be a design choice, not a trade-off.** Running everything on the device made the app simpler, not harder.

If I continue this project, I would start with real, consented data, trends over time from Apple Health, and a proper check of how stable the explanations are.

## Before you close this tab

An R² of 0.78 means about a fifth of what drives anxiety in this data is invisible to the model. In real life, that invisible part is much bigger: our relationships, our past, the things we do not put into a form.

So please treat any number from this app, or from any app, as a nudge to pay a little more attention to yourself. When did you last check in with how you are really doing?

And if anxiety is getting in the way of your life right now, please talk to someone: a mental health professional, or a person you trust. Not a number on a screen.

## References

1. National Institute of Mental Health. Anxiety disorders. [nimh.nih.gov](https://www.nimh.nih.gov/health/topics/anxiety-disorders)
2. Zhang, N. Social Anxiety Dataset. *Kaggle*. [kaggle.com/datasets/natezhang123/social-anxiety-dataset](https://www.kaggle.com/datasets/natezhang123/social-anxiety-dataset)
3. Pedregosa, F., Varoquaux, G., Gramfort, A., Michel, V., Thirion, B., Grisel, O., et al. (2011). Scikit-learn: Machine learning in Python. *Journal of Machine Learning Research, 12*, 2825-2830. [jmlr.org](https://jmlr.org/papers/v12/pedregosa11a.html)
4. Chen, T., & Guestrin, C. (2016). XGBoost: A scalable tree boosting system. In *Proceedings of the 22nd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining* (pp. 785-794). [arXiv:1603.02754](https://arxiv.org/abs/1603.02754)
5. Akiba, T., Sano, S., Yanase, T., Ohta, T., & Koyama, M. (2019). Optuna: A next-generation hyperparameter optimization framework. In *Proceedings of the 25th ACM SIGKDD International Conference on Knowledge Discovery & Data Mining* (pp. 2623-2631). [arXiv:1907.10902](https://arxiv.org/abs/1907.10902)
6. Apple. Guide to Core ML Tools. [apple.github.io/coremltools](https://apple.github.io/coremltools/docs-guides/)
7. Apple. Core ML. *Apple Developer Documentation*. [developer.apple.com/documentation/coreml](https://developer.apple.com/documentation/coreml)
8. Lundberg, S. M., & Lee, S.-I. (2017). A unified approach to interpreting model predictions. In *Advances in Neural Information Processing Systems 30 (NeurIPS)*. [arXiv:1705.07874](https://arxiv.org/abs/1705.07874)
9. Microsoft. How to add machine learning to your web application with ONNX Runtime. *ONNX Runtime Documentation*. [onnxruntime.ai](https://onnxruntime.ai/docs/tutorials/web/)
