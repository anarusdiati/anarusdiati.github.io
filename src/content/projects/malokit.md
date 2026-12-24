---
title: "Scoring a Smile: Fine-Tuning a Model to Grade Malocclusion"
description: Exploring how AI can help orthodontists assess crooked teeth, from collecting photos to scoring them on a phone.
tags:
  - Computer Vision
  - Machine Learning
  - Research
  - iOS
  - CoreML
date: 2026-08-18
featured: true
---

## Overview

Some smiles line up neatly. In others, the teeth overlap, twist, or never quite meet. Dentists have a word for this, **malocclusion**, and a practical question to go with it: how much does this mouth need treatment?

Answering it well takes a trained eye, time, and a careful record of every patient. **Malokit** is an iPhone app that explores how much of that work a phone could support. It was made by a team of three, Anin, Nico, and me, together with an orthodontist who researches malocclusion. (An orthodontist is a dentist who specializes in aligning teeth and jaws.)

The app looks at a patient's teeth in three ways:

- **Dental health** (Anin): examine the teeth using the criteria of the Dental Health Component (DHC). It does not yet produce a full IOTN-DHC grade.
- **Aesthetics** (Nana): predict the Aesthetic Component (AC), a score from 1 to 10, from one photo.
- **3D teeth** (Nico): build a 3D model of the teeth that you can turn and inspect.

<figure class="my-8">
  <img src="/projects/malokit/team-light.png" alt="A patient photo and 3D scan go to three parts: dental health by Anin, aesthetics by Nana, and 3D teeth by Nico. The results form one case for the orthodontist to review" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/team-dark.png" alt="A patient photo and 3D scan go to three parts: dental health by Anin, aesthetics by Nana, and 3D teeth by Nico. The results form one case for the orthodontist to review" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">One patient, three points of view. The app prepares the case, and the orthodontist reviews it.</figcaption>
</figure>

This post is about the second part, the aesthetic score: where the photos came from, how they were graded, and how a small neural network learned to grade new ones. Here is where it fits in a patient's journey:

<figure class="my-8">
  <video controls playsinline preload="metadata" poster="/projects/malokit/patient-journey-poster-light.jpg" aria-label="Animated story of a patient, from a dental check-up to straight teeth" class="w-full rounded-xl border border-gray-100 dark:hidden">
    <source src="/projects/malokit/patient-journey-light.mp4" type="video/mp4" />
    Your browser can't play this video.
  </video>
  <video controls playsinline preload="metadata" poster="/projects/malokit/patient-journey-poster-dark.jpg" aria-label="Animated story of a patient, from a dental check-up to straight teeth" class="hidden w-full rounded-xl border border-gray-800 dark:block">
    <source src="/projects/malokit/patient-journey-dark.mp4" type="video/mp4" />
    Your browser can't play this video.
  </video>
</figure>

## What is malocclusion?

**Occlusion** is how your upper and lower teeth meet when you close your mouth. **Malocclusion** means they do not line up the way they should. It is a family of conditions, not a single one:

<figure class="my-8">
  <img src="/projects/malokit/malocclusion-types-light.png" alt="Six drawings of teeth seen from the front: well aligned, crowding, spacing, open bite, deep bite, and crossbite" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/malocclusion-types-dark.png" alt="Six drawings of teeth seen from the front: well aligned, crowding, spacing, open bite, deep bite, and crossbite" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The front view of well-aligned teeth, and five common ways they can differ.</figcaption>
</figure>

It is also very common. A review of 77 studies estimated that about **56%** of children and adolescents worldwide have some form of it, although individual studies ranged widely [1]. Looks are only part of the story. Malocclusion can also affect chewing and speaking, and it is linked to a higher risk of tooth decay, gum disease, and injury [2].

For some people, treatment can change a lot:

<figure class="my-8">
  <img src="/projects/malokit/before-after-light.png" alt="Two drawings of the same mouth. Before: crowded, rotated and overlapping teeth. After: an even, aligned arch" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/before-after-dark.png" alt="Two drawings of the same mouth. Before: crowded, rotated and overlapping teeth. After: an even, aligned arch" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The same mouth before and after treatment, as an illustration.</figcaption>
</figure>

Not everyone who has malocclusion needs braces, though. So how do you decide who does?

## How do you score a smile?

One widely used answer is the **Index of Orthodontic Treatment Need (IOTN)**, published in 1989 [3]. It looks at the same mouth twice, with two separate questions.

### DHC: is it a health problem?

The **Dental Health Component** has five grades. The examiner looks for specific problems, often remembered as **MOCDO** (Missing teeth, Overjet, Crossbite, Displacement, Overbite). The worst one decides the grade.

<figure class="my-8">
  <img src="/projects/malokit/iotn-dhc-light.png" alt="Five cards show missing teeth, overjet, crossbite, displacement and overbite. Below them, a scale from grade 1, no need, to grade 5, very severe" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/iotn-dhc-dark.png" alt="Five cards show missing teeth, overjet, crossbite, displacement and overbite. Below them, a scale from grade 1, no need, to grade 5, very severe" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The DHC works like a checklist with a ruler. Many of its limits are measured in millimeters.</figcaption>
</figure>

### AC: how does it look?

The **Aesthetic Component** has ten grades. It grew out of an earlier scale made of ten photographs, arranged from the most to the least attractive [4]. A later study with 74 dentists helped group the grades into levels of need [5]. Here the lowest group is split in two, to separate "no need" from "slight need":

<figure class="my-8">
  <img src="/projects/malokit/iotn-ac-light.png" alt="Ten drawings of teeth numbered 1 to 10, from tidy to very irregular. Grade 1 means no need, 2 to 4 slight need, 5 to 7 borderline need, and 8 to 10 definite need" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/iotn-ac-dark.png" alt="Ten drawings of teeth numbered 1 to 10, from tidy to very irregular. Grade 1 means no need, 2 to 4 slight need, 5 to 7 borderline need, and 8 to 10 definite need" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Simplified drawings, made to show the idea. They are not the official reference photographs and should not be used for scoring.</figcaption>
</figure>

One detail is easy to miss. You are not supposed to find the picture that matches the patient. You judge **how attractive the teeth look overall**, and give the grade that feels equally attractive [6]. An open bite and a crowded smile look nothing alike, yet both can be a 7.

That makes AC quick for a person and awkward for a computer. There is nothing to measure. There is only a judgment.

### What an app could change

Grading by hand takes time and training, and two people can disagree. An app could help in two ways:

- **Automate the first pass.** It suggests a score in seconds, and the orthodontist confirms or corrects it.
- **Collect data as a side effect.** Each case is stored in the same structure: photos, scores, and a 3D scan. With consent, those records could support better care and future research.

The second one may turn out to be just as valuable as the first.

## Gathering the photos

The project needed photos of teeth taken from the front, with permission to use them for research. They came from **OMNI** (Oral and Maxillofacial Natural Images), a public dataset of 4,166 photos from 384 people, taken at the Third Affiliated Hospital of Soochow University in Changzhou, **China** [7].

OMNI shows each mouth from five directions: front, left, right, upper arch, and lower arch. AC only needs the front view. **The other four views were not wasted.** They support the DHC part and the 3D visualization, where the sides and the biting surfaces matter: how far the back teeth line up, or how the arch curves, cannot be seen from the front.

The front photos were then checked by hand. Photos with braces were removed, because brackets and wires change how a smile looks, and the score would no longer be fair.

<figure class="my-8">
  <img src="/projects/malokit/dataset-selection-light.png" alt="4,166 photos in OMNI in five views, then 903 frontal photos, then 555 photos kept after removing those with braces" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/dataset-selection-dark.png" alt="4,166 photos in OMNI in five views, then 903 frontal photos, then 555 photos kept after removing those with braces" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">From 4,166 photos to 555 for the aesthetic score. The outlined view on the left is the one AC uses.</figcaption>
</figure>

That left **555 photos** from 323 patients: 374 for training, 75 for validation (checking progress while training), and 106 for testing at the end. For deep learning, this is tiny.

## Three people, 555 photos

OMNI labels problems such as crowding, but it has no AC scores, so new ones were needed. Anin, Nico, and I each scored **all 555 photos separately**, which gave 1,665 scores. The orthodontist also left notes on about a hundred of them. Some pointed out a missing tooth or a reversed bite. One explained that a photo could not be scored at all, because the patient still had baby teeth.

<figure class="my-8">
  <img src="/projects/malokit/scoring-light.png" alt="One photo receives the scores 7 from Nana, 8 from Anin and 7 from Nico. The average, 7.3, becomes the answer the model learns" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/scoring-dark.png" alt="One photo receives the scores 7 from Nana, 8 from Anin and 7 from Nico. The average, 7.3, becomes the answer the model learns" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">An example of how one photo gets its label. The scores here are made up.</figcaption>
</figure>

## Looking at the data first

Before any training comes **EDA** (exploratory data analysis): counting, plotting, and questioning the data. Two questions mattered most here. Do the three of us agree? And are all ten grades well represented?

### Do people agree?

**Exactly the same score: only 47% of the time**, for any two of us. Within one point: 89%.

To put that in one number, there is **QWK** (quadratic weighted kappa) [8]. It compares two sets of grades and punishes big disagreements much more than small ones. A 6 against a 7 is almost forgiven. A 2 against a 9 is not. Perfect agreement is 1, and pure chance is 0. Our average was **0.918**.

That number is a yardstick. If three people reach 0.918 with each other, it makes little sense to expect a perfect 1.0 from a model that learned from them.

### The rare 9s and 10s

<figure class="my-8">
  <img src="/projects/malokit/score-distribution-light.png" alt="Number of scores for each AC grade from 1 to 10: 187, 217, 176, 153, 179, 252, 247, 130, 65, 59" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/score-distribution-dark.png" alt="Number of scores for each AC grade from 1 to 10: 187, 217, 176, 153, 179, 252, 247, 130, 65, 59" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">All 1,665 scores. Grades 6 and 7 make up 30% of them. Grades 9 and 10 together make up only 7%.</figcaption>
</figure>

The ten grades are far from balanced. Grades 9 and 10 received 124 of the 1,665 scores, about **7%**. Counted by photo, that is roughly 40 pictures out of 555.

**Why so few?** Very severe cases seem to be uncommon in general, and photos of them even more so. In a study of 281 university students in Peru, only 1.8% placed themselves at AC 8 to 10 [9]. Better access to dental care may be part of the reason, because problems can be treated before they become severe. In one public health program built around early treatment, 29 children had a definite need at age eight, and only two of them still did at age twelve [10]. That was a small study, but it shows how early care can empty the far end of the scale. It is good news for patients, and a challenge for datasets.

**What does it do to a model?** A model learns most from what it sees most. With few examples of 9 and 10, it plays safe and pulls severe cases toward the middle. The average score still looks fine, because rare cases hardly affect an average. In a clinic, that is the worst kind of mistake: the patient with the greatest need gets a milder score.

**What can be done?** Waiting for more severe cases is slow, so it helps to combine several approaches:

- **Look where severe cases go.** Referral hospitals and orthodontic departments see more of them than schools or general clinics. Several hospitals together could collect, with consent, what one cannot.
- **Make rare photos count more.** Training can give extra weight to rare grades, or show them more often. There are also methods made for this exact problem, called deep imbalanced regression, which let a rare grade borrow information from its neighbors [11].
- **Create careful variations.** Tilting, mirroring, and changing the light give more practice from the same photo. They cannot invent a new kind of malocclusion, though.
- **Report the group as well as the grade.** For a patient, "definite need" (8 to 10) matters more than the difference between a 9 and a 10.
- **Keep a person in charge**, especially when the score is high or the model is unsure.

Malokit currently uses the careful variations and the human review. Extra weight for rare grades and a wider collection of severe cases are the natural next steps.

## Teaching the model

### Round one: is a smarter design better?

The first round used an early set of scores that had not been double-checked. Seven ready-made networks were compared, and the best one was **ResNet18** (Residual Network with 18 layers), a small and well-known design [12]. The next question was whether something more tailored to teeth could do better. The ideas, in plain terms:

- **Start from scratch.** Build a small **CNN** (convolutional neural network, a type of model made for images) that learns only from teeth. It carries no outside habits, but it has very few photos to learn from.
- **Respect the order of the grades.** **CORN** (Conditional Ordinal Regression for Neural Networks) turns one hard question into several easy ones: is this higher than 1? If so, is it higher than 2? And so on [13].
- **Warm up on similar photos.** Learn from photos of gum disease first, so the network has already seen the inside of a mouth.
- **Train the final part in two stages**, with a more elaborate design.

<figure class="my-8">
  <img src="/projects/malokit/experiments-light.png" alt="Agreement with the labels for five approaches. Pretrained ResNet18 0.714, small ResNet from scratch 0.628, ResNet18 with CORN 0.608, light CNN from scratch 0.562, MobileNetV3 with custom head 0.476" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/experiments-dark.png" alt="Agreement with the labels for five approaches. Pretrained ResNet18 0.714, small ResNet from scratch 0.628, ResNet18 with CORN 0.608, light CNN from scratch 0.562, MobileNetV3 with custom head 0.476" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Round one, on 102 test photos and the early labels. The simplest option came out on top.</figcaption>
</figure>

None of them beat the plain version. When five different designs hit the same ceiling, the design is probably not what holds the model back. The labels were the next place to look.

### Round two: better answers, same network

So the network stayed the same, and the answers changed. ResNet18 was retrained on the scores from all three people. That raised a new question: when three people disagree, what is the right answer? One model was trained for each option:

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| What the model learns from | Average error (grades) | Within one grade | QWK |
|---|---|---|---|
| **Average of the three scores** | **1.11** | **67.0%** | **0.816** |
| Middle score (median) | 1.16 | 63.2% | 0.763 |
| Majority vote | 1.16 | 63.2% | 0.763 |
| All three votes as a distribution | 1.30 | 65.1% | 0.703 |

</div>

The average won. One possible reason: 7.3 says "a 7, but someone saw an 8", and that small doubt is information.

### What fine-tuning means here

The network did not start from zero. ResNet18 had already learned from ImageNet, a huge collection of everyday photos, so it knew about edges, shapes, and textures. **Fine-tuning** means continuing that training on your own task.

<figure class="my-8">
  <img src="/projects/malokit/fine-tuning-light.png" alt="A photo passes through early, middle and deep layers, which are kept and gently adjusted. The old final step, which named everyday objects, is replaced by a new final step that gives a score such as 7.2" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/fine-tuning-dark.png" alt="A photo passes through early, middle and deep layers, which are kept and gently adjusted. The old final step, which named everyday objects, is replaced by a new final step that gives a score such as 7.2" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Fine-tuning reuses what a network already knows about pictures, adjusts it slightly for teeth, and teaches one new final step to give the score. The bars show the idea, not a measurement.</figcaption>
</figure>

The recipe, in short:

- **One number out.** The score is treated as a point on a line (regression), so the model knows that 5 is closer to 6 than to 9.
- **Small steps.** All layers kept learning, with a learning rate of 0.0001, so the old knowledge was adjusted and not erased.
- **Brakes.** Dropout of 0.4 randomly switches off parts of the final layer's input, and weight decay keeps the numbers inside the network small. Both make it harder to memorize the photos.
- **The best moment, not the last.** The version kept is the one with the lowest validation error.

```python
def build_resnet(outputs=1, dropout=0.4):
    m = models.resnet18(weights="DEFAULT")        # what it learned from ImageNet
    m.fc = nn.Sequential(nn.Dropout(dropout),
                         nn.Linear(m.fc.in_features, outputs))  # the new final step
    return m

optimizer = torch.optim.AdamW(model.parameters(), lr=1e-4, weight_decay=5e-2)
```

To stretch the small dataset, every photo was changed a little each time the model saw it. This is called **augmentation**. One of the tricks, **MixUp**, blends two photos and their scores together [14].

<figure class="my-8">
  <img src="/projects/malokit/augmentation-light.png" alt="The same teeth shown six ways: original, mirrored, tilted and moved, darker, with a patch hidden, and mixed with another photo" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/augmentation-dark.png" alt="The same teeth shown six ways: original, mirrored, tilted and moved, darker, with a patch hidden, and mixed with another photo" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">One photo, many lessons. Mirroring is safe here, because an AC score does not depend on left or right.</figcaption>
</figure>

## How good is it?

For the final check, five versions of the model were trained, each on a different part of the training and validation photos. Their answers on the 106 test photos were then averaged.

<figure class="my-8">
  <img src="/projects/malokit/results-light.png" alt="Agreement measured with QWK. Two people 0.918, the model 0.822" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/results-dark.png" alt="Agreement measured with QWK. Two people 0.918, the model 0.822" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Close to the agreement between people, and not there yet.</figcaption>
</figure>

- **QWK: 0.822**, compared with 0.918 between people.
- **Average error: 1.05 grades.**
- **Within one grade: 73.6%**, compared with 89% for two people.

For context, a 2024 study trained on 1,009 photos graded by one experienced clinician. It got the exact AC grade right 34% of the time, and 82% when it only had to split patients into two groups [6]. Its data and grading are different, so this is not a contest. It does show that ten grades are hard for everyone.

The average hides the weak spot that the data hinted at earlier. Here is the error for each grade, from a single model:

<figure class="my-8">
  <img src="/projects/malokit/error-by-grade-light.png" alt="Average error for each AC grade. Grades 1 to 9 are between 0.7 and 1.4. Grade 10 is 2.4" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/error-by-grade-dark.png" alt="Average error for each AC grade. Grades 1 to 9 are between 0.7 and 1.4. Grade 10 is 2.4" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Average error by grade. Grade 10 has only five test photos, and the model got none of them exactly right.</figcaption>
</figure>

This is the shortage of 9s and 10s at work. **The patients who may need help the most are the ones the model has seen the least.** That is why Malokit suggests a score, and a person decides.

## From notebook to phone

The final model runs **on the iPhone itself** through **Core ML** (Core Machine Learning, Apple's framework for running models on a device). Photos of someone's mouth are medical data. For the aesthetic score, they never need to leave the phone, and it still works when the clinic's internet does not.

The app carries a single network trained with the same recipe, not the group of five tested above. That exact version still needs its own check on the test photos.

<figure class="my-8">
  <img src="/projects/malokit/app-flow-light.png" alt="Four steps: take a photo, check that it looks like a mouth, score it with Core ML on the phone, and show the result with its treatment need" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/app-flow-dark.png" alt="Four steps: take a photo, check that it looks like a mouth, score it with Core ML on the phone, and show the result with its treatment need" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">What happens after you take the photo.</figcaption>
</figure>

The second step is there because a model will happily score anything. Show it a cat, and it will give the cat a grade. So the app first checks whether the photo resembles the ones from training, and turns it away if it does not. This is called **out-of-distribution detection**.

## Whose teeth did the model learn from?

Every photo behind this model comes from one hospital in China, and the average age is 10.4 [7]. That is worth knowing before using it anywhere else, because **a model quietly treats its training data as normal**.

<figure class="my-8">
  <img src="/projects/malokit/data-gap-light.png" alt="The model learned from 384 people at one hospital in Changzhou, China. Two examples of other places: Indonesia, also in Asia but not identical, and Europe, where lower dental arches tend to be narrower and deeper than in Japanese patients" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/malokit/data-gap-dark.png" alt="The model learned from 384 people at one hospital in Changzhou, China. Two examples of other places: Indonesia, also in Asia but not identical, and Europe, where lower dental arches tend to be narrower and deeper than in Japanese patients" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The same model, taken to other places. The arches are simplified drawings, not measurements.</figcaption>
</figure>

### Same continent, different mouths

Take Indonesia as an example. It is in Asia, like China, but that does not make the mouths the same. A study in Medan compared X-rays of 66 patients with a similar jaw relationship, some from Indigenous groups and some Chinese-Indonesian. The upper and lower jaws were about as long in both. What differed was the position of the upper jaw and chin in the face, and the angle between the nose and the lip [15].

With a dataset from Europe, the reference would shift again. It is tempting to say that European jaws are simply bigger, but the research describes a difference in **shape**: compared with Japanese patients, Caucasian patients had narrower and deeper lower dental arches [16].

Even the scale itself has been questioned. Researchers in Malaysia argued that the AC leans toward malocclusions seen in Caucasian patients. It leaves out a reverse overjet, where the lower front teeth sit ahead of the upper ones, which is more common in Asian populations [17].

### Different places, different cases

The mix of cases changes too. This is the field of **epidemiology**, the study of how a condition is spread across a population. The review that found 56% worldwide reported 48% for Asia and 81% for Africa [1].

It can vary even within one country. Here is what studies in Indonesia report:

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Where | Who | What was reported |
|---|---|---|
| National, Ministry of Health survey | Ages 12 to 15 | 15.6% with malocclusion, the highest of any age group [18] |
| National, as quoted in research papers | General population | Almost 80% [19] |
| Gresik, East Java | 46 students, ages 11 to 13 | 89% in Angle Class I, where the back teeth meet normally [19] |
| Central Jakarta | 95 students, ages 15 to 17 | About a quarter placed themselves at AC 8 to 10 [20] |
| Tidore, North Maluku | 100 high school students | 94% at AC 1 to 4, and none at 8 to 10 [21] |

</div>

These studies used different methods, ages, and definitions, so they cannot be compared directly. In Jakarta, for instance, the students rated themselves. Indonesia also has its own measure, **IKPO** (*Indikator Kebutuhan Perawatan Ortodonti*, or Orthodontic Treatment Needs Indicator), a questionnaire about how much a person needs treatment [18].

### The missing piece: open data

What is hard to find is an official, public set of Indonesian dental photos that allows research use. We did not find one, and most open datasets come from other countries. The same is true for many places. Without local photos, nobody can say how well a model like this would work there.

This is where the second benefit of an app becomes useful. With proper consent and ethical approval, each recorded case could slowly add up to the dataset that is missing today.

## Reading the results with care

A score like 0.822 only means something with its context.

**Which number to trust.** A second test, called 5-fold cross-validation, lets the photos take turns being the exam. It gave a higher QWK of 0.838. However, some patients were photographed several times over the years, and the photos were divided one by one, not patient by patient. For 259 of the 449 photos, the model had already seen another photo of the same person. That makes 0.838 look better than it would be for new patients. In the separate test set, only 3 of 106 photos share a patient with the rest, so 0.822 is the fairer number to quote.

**It may still be slightly optimistic.** The same test photos were also used to compare the four kinds of labels. A fresh set of photos would give a cleaner answer.

**The scores need expert eyes.** The 0.918 shows that three people agree with each other, not that they are right. For clinical use, the photos should be scored by trained examiners, by orthodontists, or ideally by both.

**The model needs real patients.** The next real test is in a clinic, with new patients photographed on the spot and scored by an expert at the same time. That can happen in any country. Indonesia is one example in this post, not a requirement.

## Lessons from 555 smiles

The most useful step was not a cleverer network. It was three people sitting down to score the same photos, slowly and separately. That step also gave us a yardstick: without knowing how often people agree, nobody could say if 0.822 is good or bad.

The second lesson is to look at the edges of the data, not only the average. A model can be right most of the time and still miss the people who need it most.

And the last one is a question to ask before any metric: **whose teeth are these?** Where the photos came from, who scored them, and who is missing will shape the answer long before the training starts.

*Malokit is a research and learning project. It supports an orthodontist's judgment and does not provide a diagnosis.*

## References

1. Lombardo, G., Vena, F., Negri, P., Pagano, S., Barilotti, C., Paglia, L., Colombo, S., Orso, M., & Cianetti, S. (2020). Worldwide prevalence of malocclusion in the different stages of dentition: A systematic review and meta-analysis. *European Journal of Paediatric Dentistry, 21*(2), 115-122. [ejpd.eu](https://www.ejpd.eu/abstract-pubmed/worldwide-prevalence-of-malocclusion-in-the-different-stages-of-dentition-a-systematic-review-and-meta-analysis/)
2. De Ridder, L., Aleksieva, A., Willems, G., Declerck, D., & Cadenas de Llano-Pérula, M. (2022). Prevalence of orthodontic malocclusions in healthy children and adolescents: A systematic review. *International Journal of Environmental Research and Public Health, 19*(12), 7446. [doi:10.3390/ijerph19127446](https://doi.org/10.3390/ijerph19127446)
3. Brook, P. H., & Shaw, W. C. (1989). The development of an index of orthodontic treatment priority. *European Journal of Orthodontics, 11*(3), 309-320. [PubMed](https://pubmed.ncbi.nlm.nih.gov/2792220/)
4. Evans, R., & Shaw, W. (1987). Preliminary evaluation of an illustrated scale for rating dental attractiveness. *European Journal of Orthodontics, 9*, 314-318.
5. Richmond, S., Shaw, W. C., O'Brien, K. D., Buchanan, I. B., Stephens, C. D., Andrews, M., & Roberts, C. T. (1995). The relationship between the index of orthodontic treatment need and consensus opinion of a panel of 74 dentists. *British Dental Journal, 178*, 370-374. [doi:10.1038/sj.bdj.4808776](https://doi.org/10.1038/sj.bdj.4808776)
6. Stetzel, L., Foucher, F., Jang, S. J., Wu, T.-H., Fields, H., Schumacher, F., Richmond, S., & Ko, C.-C. (2024). Artificial intelligence for predicting the aesthetic component of the index of orthodontic treatment need. *Bioengineering, 11*(9), 861. [doi:10.3390/bioengineering11090861](https://doi.org/10.3390/bioengineering11090861)
7. Xue, P., Ge, J., Jiang, X., Song, S., Wu, Z., Huo, Y., Xie, W., Shen, L., Zhou, X., Liu, X., & Gu, M. (2025). *Oral imaging for malocclusion issues assessments: OMNI dataset, deep learning baselines and benchmarking*. [arXiv:2505.15637](https://arxiv.org/abs/2505.15637)
8. Cohen, J. (1968). Weighted kappa: Nominal scale agreement with provision for scaled disagreement or partial credit. *Psychological Bulletin, 70*(4), 213-220. [doi:10.1037/h0026256](https://doi.org/10.1037/h0026256)
9. Bernabé, E., & Flores-Mir, C. (2006). Normative and self-perceived orthodontic treatment need of a Peruvian university population. *Head & Face Medicine, 2*, 22. [doi:10.1186/1746-160X-2-22](https://doi.org/10.1186/1746-160X-2-22)
10. Väkiparta, M. K., Kerosuo, H. M., Nyström, M. E., & Heikinheimo, K. A. (2005). Orthodontic treatment need from eight to 12 years of age in an early treatment oriented public health care system: A prospective study. *The Angle Orthodontist, 75*(3), 344-349. [PubMed](https://pubmed.ncbi.nlm.nih.gov/15898371/)
11. Yang, Y., Zha, K., Chen, Y.-C., Wang, H., & Katabi, D. (2021). Delving into deep imbalanced regression. In *Proceedings of the 38th International Conference on Machine Learning* (PMLR 139). [arXiv:2102.09554](https://arxiv.org/abs/2102.09554)
12. He, K., Zhang, X., Ren, S., & Sun, J. (2016). Deep residual learning for image recognition. In *Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition* (pp. 770-778). [doi:10.1109/CVPR.2016.90](https://doi.org/10.1109/CVPR.2016.90)
13. Shi, X., Cao, W., & Raschka, S. (2021). *Deep neural networks for rank-consistent ordinal regression based on conditional probabilities*. [arXiv:2111.08851](https://arxiv.org/abs/2111.08851)
14. Zhang, H., Cisse, M., Dauphin, Y. N., & Lopez-Paz, D. (2018). mixup: Beyond empirical risk minimization. In *International Conference on Learning Representations*. [arXiv:1710.09412](https://arxiv.org/abs/1710.09412)
15. Sofyanti, E., Christy, A., Edwin, F., Sitanggang, M., Sufarnap, E., & Radzi, Z. (2025). McNamara analysis comparison between Indigenous and Chinese ethnic with skeletal class I malocclusion in Medan. *Journal of Orthodontic Science, 14*, 6. [doi:10.4103/jos.jos_92_24](https://doi.org/10.4103/jos.jos_92_24)
16. Nojima, K., McLaughlin, R. P., Isshiki, Y., & Sinclair, P. M. (2001). A comparative study of Caucasian and Japanese mandibular clinical arch forms. *The Angle Orthodontist, 71*(3), 195-200. [Angle Orthodontist](https://angle-orthodontist.kglmeridian.com/downloadpdf/view/journals/angl/71/3/article-p195.pdf)
17. Khasim, S., Abdullah, A. A. A., Yahya, N. A., & Megat Abdul Wahab, R. (2013). Assessment of orthodontic treatment needs using a modified aesthetic scale. *Sains Malaysiana, 42*(6), 759-764. [PDF](https://core.ac.uk/download/11495106.pdf)
18. Utari, T. R., & Putri, M. K. (2019). Orthodontic treatment needs in adolescents aged 13-15 years using orthodontic treatment needs indicators. *Journal of Indonesian Dental Association, 2*(2), 49-55. [doi:10.32793/jida.v2i2.402](https://doi.org/10.32793/jida.v2i2.402)
19. Ardani, I. G. A. W., Rahmawati, D., Nugraha, A. P., Pramusita, A., & Ariyadi, S. K. (2024). Malocclusion prevalence in 11-13 years old student in the Madrasah Tsanawiyah Melirang, Gresik. *Indonesian Journal of Dental Medicine, 7*(2), 64-66. [doi:10.20473/ijdm.v7i2.2024.64-66](https://doi.org/10.20473/ijdm.v7i2.2024.64-66)
20. Sari, C. N., Jazaldi, F., & Ismah, N. (2020). Association between psychosocial status and orthodontic treatment needs in Indonesian high school students. *Pesquisa Brasileira em Odontopediatria e Clínica Integrada, 20*, e5649. [doi:10.1590/pboci.2020.115](https://doi.org/10.1590/pboci.2020.115)
21. Angkotasan, M. T., Himawati, M., & Darwis, R. S. (2024). Korelasi antara tingkat keparahan maloklusi berdasarkan dental health component dan aesthetic component dari IOTN dengan kesadaran mencari perawatan maloklusi: studi cross-sectional. *Jurnal Kedokteran Gigi Universitas Padjadjaran, 36*(1). [doi:10.24198/jkg.v36i1.51155](https://doi.org/10.24198/jkg.v36i1.51155)
