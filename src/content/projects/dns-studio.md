---
title: "From Brushstrokes to Feelings: Building an Emotion and Art Style Classifier for Paintings"
description: How three art lovers built one app, and how a model was trained to predict the emotions a painting evokes.
tags:
  - Machine Learning
  - Computer Vision
  - iOS
  - CoreML
  - Human-Centered AI
date: 2026-05-21
featured: false
---

## Overview

I have loved drawing and painting since I was a child. What I did not expect was for a team project to bring that part of me back.

This project started as a team challenge at the Apple Developer Institute for AIML, where teams were formed around shared interests. Three of us turned out to have the same one: art. Daffa, Savio, and I wanted to explore it together, and somewhere along the way the old spark returned. I am really happy about that, and very grateful to them for it.

The result is **DNS Studio**, an app that runs on iPad. If the name makes you think of internet servers, sorry: it is simply **D**affa, **N**ana, and **S**avio, heheh. The app has three connected parts:

- **Analyze** (my part): look at a painting and estimate which emotions it evokes, plus its art style.
- **Create** (Daffa): turn your own picture into a painted style with style transfer.
- **Learn** (Savio): follow a painting tutorial that breaks an image into layers.

<figure class="my-8">
  <img src="/projects/dns-studio/app-journey-light.png" alt="Three parts of the DNS Studio iPad app: analyze a painting, restyle an image, and learn to paint it in layers" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/app-journey-dark.png" alt="Three parts of the DNS Studio iPad app: analyze a painting, restyle an image, and learn to paint it in layers" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The three parts of DNS Studio. You look at a painting, make something in that spirit, then learn how to paint it.</figcaption>
</figure>

This post is about my part, and about two questions: **can a model learn how a painting makes people feel, and can it recognize the style it was painted in?**

## One painting, many feelings

Think about the last painting that stopped you. Would the person next to you have felt the same thing? Probably not exactly, and that is what makes this problem interesting.

To teach a model about this, I needed two things: people's reactions to paintings, and the paintings themselves. They came from two connected sources.

### ArtEmis: how people feel

[ArtEmis](https://www.artemisdataset.org/) is a research dataset that asked people which emotion an artwork made them feel and why [1]. The version I worked with has 454,684 annotations on 80,031 artworks. Each row names the painting, its art style, the chosen emotion, and the reason in the person's own words.

Before I show you what is inside, try it yourself. Take a moment with this painting by Claude Monet.

<figure class="my-8">
  <img src="/projects/dns-studio/monet-impression-sunrise.jpg" alt="Claude Monet's Impression, Sunrise: a hazy blue harbor at dawn, with small dark rowboats in the foreground and an orange-red sun reflected on the water." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:border-gray-800" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Claude Monet, <em>Impression, Sunrise</em>, 1872. Public domain, image from WikiArt [12].</figcaption>
</figure>

**What emotion do you feel when you look at it?** Maybe it is calm. Maybe it is a little lonely. Whatever your answer is, the person next to you may see something else in the same painting, and neither of you is wrong.

ArtEmis asked people the same kind of question, and gave them nine options: amusement, awe, contentment, excitement, anger, disgust, fear, sadness, and "something else". Here is what some of them said about this exact painting:

<figure class="my-8">
  <img src="/projects/dns-studio/artemis-sample-light.png" alt="Five ArtEmis rows for Monet's Impression, Sunrise, each with an emotion and a written reason" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/artemis-sample-dark.png" alt="Five ArtEmis rows for Monet's Impression, Sunrise, each with an emotion and a written reason" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">A small excerpt from ArtEmis [1]. Five people looked at the same Monet and gave five different emotions.</figcaption>
</figure>

Did anyone pick the same emotion as you? Most works in the dataset have five or six votes like these. I trained on the emotion votes and the style labels. The written reasons were not used for training, but they are a joy to read.

> **A note on perspective.** These votes are not a universal truth about art. The annotators were recruited online through Amazon Mechanical Turk, and they explained their feelings in English. The paper does not report where they come from [1], but they most likely do not represent how people in Indonesia, for example, would respond. Where we grow up shapes how we see art: our culture, our memories, even what a sunrise over a harbor means to us. A later project, ArtELingo, collected new annotations in Arabic and Chinese for this very reason [5]. So if your answer is different from the dataset, or from my model, that does not make it wrong. It simply comes from a different background.

### WikiArt: the paintings and their styles

The images come from [WikiArt](https://www.wikiart.org/), an online encyclopedia of visual art with around 250,000 artworks by 3,000 artists [12]. ArtEmis was built on a part of that collection, so every annotated work has a matching image and an **art style** label.

An art style is a shared way of painting. Impressionism chases light with loose brushstrokes. Ukiyo-e, the Japanese woodblock tradition, uses clear outlines and flat color. Baroque loves drama between light and shadow. My training data covers 27 of these styles, and it is uneven too: Impressionism has 12,867 works, while Action Painting has 98.

<figure class="my-8">
  <img src="/projects/dns-studio/wikiart-sample-light.jpg" alt="Eight WikiArt paintings with their style labels: Ukiyo-e by Hokusai, Baroque by Vermeer, Romanticism by Friedrich, Impressionism by Monet, Pointillism by Seurat, Post-Impressionism by Van Gogh, Art Nouveau by Klimt, Cubism by Juan Gris" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/wikiart-sample-dark.jpg" alt="Eight WikiArt paintings with their style labels: Ukiyo-e by Hokusai, Baroque by Vermeer, Romanticism by Friedrich, Impressionism by Monet, Pointillism by Seurat, Post-Impressionism by Van Gogh, Art Nouveau by Klimt, Cubism by Juan Gris" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Eight paintings from my training data, grouped by their WikiArt style label [12]. All eight artworks are in the public domain.</figcaption>
</figure>

### One painting, 50 votes

Some works have many more votes. The Monet you just looked at has 50, and they land on seven different emotions.

<figure class="my-8">
  <img src="/projects/dns-studio/votes-light.jpg" alt="Monet's Impression, Sunrise and its 50 ArtEmis votes: contentment 21, awe 15, excitement 5, fear 3, sadness 3, something else 2, amusement 1, anger and disgust 0" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/votes-dark.jpg" alt="Monet's Impression, Sunrise and its 50 ArtEmis votes: contentment 21, awe 15, excitement 5, fear 3, sadness 3, something else 2, amusement 1, anger and disgust 0" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The votes for Monet's <em>Impression, Sunrise</em> in ArtEmis [1]. Contentment leads, but it is not a majority. Painting: Claude Monet, 1872, public domain.</figcaption>
</figure>

So what is the "correct" emotion here? If I kept only the winner, I would throw away 29 of the 50 opinions. Instead, I turned the votes into proportions: 42% contentment, 30% awe, 10% excitement, and so on. This is called a **soft label**. The model learns the whole spread of reactions, not a single answer.

## Preparing the data: the simple version first

My first approach was simple. I used the data more or less as it came:

1. **Convert the votes** for each painting into proportions that add up to 1.
2. **Find the dominant emotion**, the one with the most votes, to use for splitting and scoring.
3. **Split the paintings** into 70% training (56,021), 15% validation (12,005), and 15% test (12,005), keeping the emotion mix the same in each part.
4. **Prepare the images**: resize, crop, and normalize. Training images also got small random flips, rotations, and color changes, so the model would not just memorize them.

Then I trained on it, and the result looked decent until I checked each emotion separately. Some of them almost never appeared in the predictions. The reason was sitting in the data all along.

<figure class="my-8">
  <img src="/projects/dns-studio/imbalance-light.png" alt="Paintings per dominant emotion, from contentment 28,198 down to anger 374" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/imbalance-dark.png" alt="Paintings per dominant emotion, from contentment 28,198 down to anger 374" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Dominant emotion per painting. When emotions tie, the first one in the dataset's order is counted.</figcaption>
</figure>

Contentment is the dominant emotion in 28,198 paintings. Anger is the dominant emotion in only 374. A model trained on this learns a lazy but effective habit: when in doubt, say contentment. My first model gave that answer for 53% of the test paintings, and it never predicted anger once.

### The fix: change what the model sees

I could not create more angry paintings, but I could change how often the model met them. From the second version on, I used a **weighted random sampler**. Each painting gets a weight of 1 divided by the number of training paintings that share its dominant emotion, so rare emotions are picked more often.

<figure class="my-8">
  <img src="/projects/dns-studio/sampling-light.png" alt="Paintings shown per epoch by emotion, before and after weighted sampling; after sampling every emotion is drawn about 6,225 times" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/sampling-dark.png" alt="Paintings shown per epoch by emotion, before and after weighted sampling; after sampling every emotion is drawn about 6,225 times" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">What one round of training looks like before and after weighted sampling.</figcaption>
</figure>

On average, every emotion now gets about 6,225 draws per epoch. Contentment is shown less, and anger is shown far more. There is a catch, though: the model still has only 262 anger paintings to learn from, repeated about 24 times per epoch. Sampling balances attention. It does not create new information.

## Three models, three lessons

Before touching any images, I built a small baseline from the spreadsheet alone, using simple models to learn how the data behaved. It could not see a single brushstroke, so the next step was clear: let the model look.

### Choosing a model for an iPad: ResNet or EfficientNet?

In my early exploration I also tried **ResNet** [3], the network many image projects start with. It was only a first look, not a full experiment, so I have no scores to share from it. But it raised a useful question: which network makes sense when the final result has to live on an iPad?

A model on a server can be as heavy as the budget allows. A model inside an app cannot. These are the things I had to weigh:

- **Accuracy on art.** It has to work on paintings, not only on everyday photos.
- **Size.** The model ships with the app, so every megabyte is part of the download.
- **Speed on the device.** People expect an answer right after they choose a picture.
- **Training cost.** I trained on my own MacBook, so each experiment had to finish in hours.
- **A clear path to Core ML.** A model I cannot convert is a model I cannot ship.

<figure class="my-8">
  <img src="/projects/dns-studio/model-tradeoff-light.png" alt="ResNet-50, EfficientNet-B0 and EfficientNetV2-S. ImageNet accuracy 76.0, 77.1, 83.9 percent. Weights at 16-bit 51, 11, 43 MB. iPhone 12 latency 2.7 ms, 1.7 ms, not reported" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/model-tradeoff-dark.png" alt="ResNet-50, EfficientNet-B0 and EfficientNetV2-S. ImageNet accuracy 76.0, 77.1, 83.9 percent. Weights at 16-bit 51, 11, 43 MB. iPhone 12 latency 2.7 ms, 1.7 ms, not reported" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">ResNet-50 and the two EfficientNets I trained. Accuracy and parameter counts from [8], [9], latency from Apple researchers [10]. File sizes are my estimate from the parameter counts.</figcaption>
</figure>

**EfficientNet-B0** does very well on this list. On ImageNet, a standard benchmark of everyday photos, it reaches 77.1% with 5.3 million parameters, while ResNet-50 is listed at 76.0% with 26 million [8]. A smaller file does not always mean a faster model, though. Apple researchers found only a weak link between parameter count and speed on a phone [10]. Their own test covers both networks on an iPhone 12: about 1.7 milliseconds for EfficientNet-B0 and 2.7 for ResNet-50.

**The same pattern shows up on paintings.** A 2021 study compared seven networks on art classification, including WikiArt styles, which is very close to my task. With pretrained weights, EfficientNet-B3 reached 69.2%, ahead of ResNet at 65.8%, while using less than half the parameters [13]. EfficientNet was not the overall winner on styles. A heavier network, ResNeSt, scored slightly higher at 70.0%. Still, EfficientNet came close to the top with less than half of that network's size.

**EfficientNetV2-S** is a different trade. It is not much smaller than ResNet-50. What it offers is more accuracy for a similar size, 83.9% on ImageNet, and its early layers are designed to train faster on modern hardware [9]. After V1, I had room to spend some megabytes on better features, and the final app model is still only about 42 MB.

There is a fair point on the other side. ResNet is far from outdated. With a modern training recipe, ResNet-50 reaches 80.4% on ImageNet [11]. And since I did not run a full side-by-side test on ArtEmis, I cannot claim that EfficientNet is the best network for this task.

What I can say is that I did not choose it for being the newest or the biggest. I chose it because the trade-off fit the project: accurate enough, light enough, and practical to train and ship. For an app, I think that matters more than the top line of a leaderboard.

### The other choices

Each of these answered a specific problem:

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Problem | What I used | Why |
|---|---|---|
| Not enough paintings to start from zero | Transfer learning | The network already knows edges, colors, and shapes from photos. I only adapted the later layers to paintings. |
| People disagree about emotions | KL divergence loss [4] | It compares two distributions, so the model learns from all the votes, not only the winner. |
| Rare emotions get ignored | Weighted random sampler | It balances what the model sees without inventing new paintings or votes. |
| Emotion alone is a vague signal | Multi-task learning with art style [2] | Style is a clearer target, and it pushes the network to notice brushwork and palette. |
| A model is hard to inspect | Grad-CAM [7] | It shows which areas influenced an answer, with no retraining. |
| The app must work offline | Core ML | It runs the model directly on the iPad. |

</div>

### V1: learning to see

V1 used **EfficientNet-B0** [8], a compact network with about 4.7 million parameters in my setup, reading images at 224 x 224 pixels. It stopped improving after six epochs.

<figure class="my-8">
  <img src="/projects/dns-studio/model-v1-light.jpg" alt="V1 flow: 224 pixel image, EfficientNet-B0, emotion head. V1 answered contentment for 53.4 percent of test paintings and never anger" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/model-v1-dark.jpg" alt="V1 flow: 224 pixel image, EfficientNet-B0, emotion head. V1 answered contentment for 53.4 percent of test paintings and never anger" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">How V1 works, and what it answered. More than half of its answers were contentment.</figcaption>
</figure>

It reached **49.6% accuracy**, the highest of all three versions. It was also the least balanced. It found 80.5% of the contentment paintings, 3.1% of the disgust ones, and none of the anger ones.

**Lesson:** a good overall score can hide a model that ignores the hard cases.

This is why I also tracked **macro recall**. Recall asks: of all the paintings people found sad, how many did the model find? Macro recall averages that over all nine emotions, so anger counts as much as contentment. V1 scored only 27.2%.

### V2: a bigger network and fairer training

V2 moved to **EfficientNetV2-S** [9], with about 20.9 million parameters, and added the weighted sampler. Training went in two stages, first at 224 pixels and then at 300, so the model could pick up finer detail.

Accuracy dropped to **45.5%**, but macro recall rose to **32.7%**. The model had stopped hiding behind contentment.

I also added **Grad-CAM** [7], which draws a heatmap of the areas that influenced a prediction the most. It is a way to ask the model, "What are you looking at?"

<figure class="my-8">
  <img src="/projects/dns-studio/model-v2-light.jpg" alt="V2: weighted sampling, then training at 224 pixels, then at 300 pixels. Below, a Grad-CAM heatmap for awe on Monet's Impression, Sunrise" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/model-v2-dark.jpg" alt="V2: weighted sampling, then training at 224 pixels, then at 300 pixels. Below, a Grad-CAM heatmap for awe on Monet's Impression, Sunrise" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">How V2 was trained, and a real Grad-CAM example. For awe, V2 focused on the glowing sky and the water around the front boat. This painting was not in its training data.</figcaption>
</figure>

Not every heatmap is this readable. On the same Monet, the map for contentment lit up only a few small spots. I treat Grad-CAM as a clue, not as proof.

**Lesson:** losing some accuracy can be the price of a fairer model.

### V3: learning style and emotion together

V3 started from an intuition any art lover would recognize. How a painting feels is tied to how it is painted: the brushwork, the palette, the composition. The votes support this. Impressionist works get 42% of their votes as contentment on average. In Early Renaissance works, awe leads with 26%. In Pop Art, amusement leads with 24%. So what if the model learned art style at the same time?

This is **multi-task learning** [2]: related tasks share one network and can help each other learn. V3 keeps the EfficientNetV2-S backbone and gives it two heads:

- an **emotion head** with nine outputs, trained on the distribution of annotator votes, because one painting can evoke several emotions
- a **style head** with 27 outputs, trained on WikiArt style labels such as Impressionism, Baroque, and Ukiyo-e. WikiArt is also a common benchmark for style classification [6].

<figure class="my-8">
  <img src="/projects/dns-studio/architecture-light.png" alt="V3 architecture: a 300 by 300 painting goes through an EfficientNetV2-S backbone to a 1,280 number embedding, which feeds an emotion head with 9 outputs and a style head with 27 outputs" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/architecture-dark.png" alt="V3 architecture: a 300 by 300 painting goes through an EfficientNetV2-S backbone to a 1,280 number embedding, which feeds an emotion head with 9 outputs and a style head with 27 outputs" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The V3 architecture. Emotion is the main task, so it has the larger weight in the loss.</figcaption>
</figure>

V3 did not start from zero. It continued from the V2 weights, and only the style head was new. Its best checkpoint came at epoch 12 of 15.

It reached **45.7% accuracy** and **34.5% macro recall**, and it identified the right style out of 27 for **65.2%** of the test paintings.

<figure class="my-8">
  <img src="/projects/dns-studio/versions-light.png" alt="V1, V2, V3 accuracy 49.6, 45.5, 45.7 percent; macro recall 27.2, 32.7, 34.5 percent" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/versions-dark.png" alt="V1, V2, V3 accuracy 49.6, 45.5, 45.7 percent; macro recall 27.2, 32.7, 34.5 percent" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">All three versions on paintings that none of them saw during training.</figcaption>
</figure>

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| | V1 | V2 | V3 (final) |
|---|---|---|---|
| Backbone | EfficientNet-B0 | EfficientNetV2-S | EfficientNetV2-S |
| Image size | 224 px | 224, then 300 px | 300 px |
| Weighted sampling | No | Yes | Yes |
| Learns | Emotion | Emotion | Emotion and style |
| Accuracy | 49.6% | 45.5% | 45.7% |
| Macro recall | 27.2% | 32.7% | **34.5%** |
| Style accuracy | n/a | n/a | **65.2%** |

</div>

Was V3 a huge leap over V2 on emotion? No. The gain is small. I chose it because it was the most balanced of the three, and because one network now answers two questions. For an app about art, knowing that a painting feels calm *and* looks Impressionist is much richer than knowing only one of them.

## Emotion by emotion

Averages are tidy, but feelings are not, so here is each one.

<figure class="my-8">
  <img src="/projects/dns-studio/emotions-light.png" alt="Recall per emotion, V1 versus V3: contentment 80.5 to 61.3; awe 31.4 to 34.1; amusement 32.3 to 25.1; sadness 32.6 to 45.8; fear 27.0 to 36.2; something else 25.4 to 37.3; excitement 12.5 to 35.1; disgust 3.1 to 21.9; anger 0.0 to 13.6" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/emotions-dark.png" alt="Recall per emotion, V1 versus V3: contentment 80.5 to 61.3; awe 31.4 to 34.1; amusement 32.3 to 25.1; sadness 32.6 to 45.8; fear 27.0 to 36.2; something else 25.4 to 37.3; excitement 12.5 to 35.1; disgust 3.1 to 21.9; anger 0.0 to 13.6" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Recall per emotion in V1 and V3.</figcaption>
</figure>

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Emotion | Paintings where it is dominant | V1 recall | V2 recall | V3 recall |
|---|---|---|---|---|
| Contentment | 28,198 (35.2%) | 80.5% | 61.7% | 61.3% |
| Awe | 15,687 (19.6%) | 31.4% | 32.5% | 34.1% |
| Amusement | 11,513 (14.4%) | 32.3% | 27.6% | 25.1% |
| Sadness | 6,729 (8.4%) | 32.6% | 41.9% | 45.8% |
| Fear | 6,507 (8.1%) | 27.0% | 36.8% | 36.2% |
| Something else | 5,093 (6.4%) | 25.4% | 38.5% | 37.3% |
| Excitement | 3,704 (4.6%) | 12.5% | 31.0% | 35.1% |
| Disgust | 2,226 (2.8%) | 3.1% | 19.5% | 21.9% |
| Anger | 374 (0.5%) | 0.0% | 4.5% | 13.6% |

</div>

- **Contentment** is still the easiest to find. It lost recall because the model no longer uses it as a default answer.
- **Awe** barely moved. V3 calls 24% of the awe paintings contentment. A quiet, beautiful landscape can easily be both.
- **Amusement** is the one emotion that got steadily worse. My guess is that humor depends on what is happening in the scene, which is harder to read than color or mood.
- **Sadness** has the best recall after contentment, up from 32.6% to 45.8%.
- **Fear** improved too, but 24% of the fear paintings are read as sadness.
- **Something else** is hard by design, since it collects everything that did not fit the other eight.
- **Excitement** and **disgust** gained the most from balanced training. The cost is false alarms: when V3 says excitement, it is right only about 9% of the time.
- **Anger** is still mostly unsolved. The 13.6% is 3 paintings out of 22, so please read it as a hint, not a result.

<figure class="my-8">
  <img src="/projects/dns-studio/confusion-light.png" alt="V3 confusion matrix for the six emotions with enough unseen test paintings" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/confusion-dark.png" alt="V3 confusion matrix for the six emotions with enough unseen test paintings" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">What V3 answers for the six emotions with at least 300 clear test examples.</figcaption>
</figure>

The model gets the exact top emotion a little under half the time. That sounds low until you remember that the people in the dataset often disagree too. In about a quarter of all paintings, two or more emotions tie for first place. For paintings with a clear winner, the right emotion is in V3's top three 79.6% of the time. This is why the app shows several emotions with their percentages instead of one confident word.

## Style by style

V3 also names the art style, and here it is on firmer ground. It picks the right one out of 27 about **65.2%** of the time. Guessing Impressionism, the most common style, every time would get only about 17%.

<figure class="my-8">
  <img src="/projects/dns-studio/art-styles-light.png" alt="V3 style recognition per style, from Ukiyo-e 92.3 percent to New Realism 8.7 percent" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/art-styles-dark.png" alt="V3 style recognition per style, from Ukiyo-e 92.3 percent to New Realism 8.7 percent" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">How often V3 recognizes each style.</figcaption>
</figure>

- **Easy to spot:** Ukiyo-e (92.3%) and Northern Renaissance (84.5%) have a look of their own. Impressionism (75.2%) also does well, helped by having the most examples.
- **Easy to confuse:** Post-Impressionism (49.7%) is most often mistaken for Impressionism, the movement it grew out of. Fauvism (30.0%) gets split between Expressionism and Post-Impressionism, which share its bold color.
- **Still weak:** New Realism (8.7%) has only 314 works in the whole dataset, and just 23 in this test.

I find these mistakes reassuring. Styles in art history overlap and borrow from each other, and the model gets lost in many of the same places a student would.

## What the ArtEmis researchers did, and what I did differently

I was not the first to predict emotions from paintings. The ArtEmis team did it in the same paper that introduced the dataset [1], and their work inspired mine. Most of the time, I can feel something when I look at a painting, and I am sure that the same artwork can stir a different emotion in each of us. ArtEmis turned that belief into data I could work with. So what is different here?

Their main goal was **language**. They collected the annotations, then trained "neural speakers", models that look at an artwork and write an emotional explanation the way a person might. Predicting emotion from an image was a supporting step. For that, they fine-tuned a ResNet-32 with a KL divergence loss. My use of soft labels follows the same idea.

My goal was **recognition inside an app**. I wanted one small model that could tell you the emotion and the style of a painting on an iPad.

<figure class="my-8">
  <img src="/projects/dns-studio/research-gap-light.png" alt="ArtEmis research goes from a painting to an emotion to a generated explanation. My work goes from a painting to emotion and style, with balanced training, to an iPad app" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/research-gap-dark.png" alt="ArtEmis research goes from a painting to an emotion to a generated explanation. My work goes from a painting to emotion and style, with balanced training, to an iPad app" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Two projects built on the same annotations. Left to right: the data, the models, and the final result.</figcaption>
</figure>

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| | ArtEmis research [1] | My work |
|---|---|---|
| Main question | Can a machine explain the emotion an artwork evokes? | Can a small model recognize emotion and style in an app? |
| Role of the data | Created it | Reused the votes and style labels |
| Image model | ResNet-32, emotion only | EfficientNetV2-S, emotion and 27 styles |
| Rare emotions | Notes that positive emotions are far more common; no balancing step described in the main paper | Weighted sampling, with results reported for every emotion |
| Explanation | Generated by a trained language model | Prepared text chosen by rules |
| Final result | A dataset and research models | A model that runs on iPad |

</div>

The gap I worked on is in the middle and at the end of that table: **giving rare emotions a fair chance, learning style together with emotion, and bringing the result to a device people can hold.** It is an applied contribution, not a new algorithm.

How do the numbers compare? The paper scores its image model only on artworks where more than half of the votes agree, and reports 60.2% [1]. Scored by the same rule on my own test paintings, V1 gets 61.9% and V3 gets 58.1%. The test sets are different, so this is a rough comparison. It does tell me that my models are in the same range, and that V3 gives up a little accuracy for better balance.

There is also something they did that I did not. Their models write a new explanation for each artwork, while mine picks from prepared text. The written reasons in ArtEmis are still waiting for me there.

## What I got wrong along the way

Two mistakes taught me more than any training run.

**The labels were in a different order than I assumed.** In my early notebooks, I read the nine vote columns alphabetically. ArtEmis uses its own order. The training itself was not affected, because the numbers stayed in the same positions, but the names were wrong: what I had been calling "awe" was actually contentment. I fixed the order in V3 and confirmed it by matching all 80,031 paintings against the raw annotations.

**My first V3 score was too good.** Fixing the label order also quietly changed the random split. Since V3 continued from V2, 2,158 of its 12,005 test paintings had already been seen during V2's training, including most of the rare emotions. This is called **data leakage**, and it had pushed macro recall up to about 44%. So I tested all three versions again, using only paintings that none of them had trained on. Every score in this post comes from that second test.

For the record, the second test uses the 5,006 paintings that sit in the test set of both splits. Accuracy and recall count the 3,683 of them with one clear top emotion. Excitement, disgust, and anger were too rare there, so their recall uses every painting left out of training, validation included: 271, 128, and 22 paintings.

The new number is lower. It is also one I can stand behind.

## From notebook to iPad

A model in a notebook is not something you can hold up to a painting. I converted V3 to Core ML with 16-bit precision, which brought it down to about 42 MB. It runs entirely on the device, with no internet connection needed.

In the app, you give it a picture, and the result comes back in three parts.

<figure class="my-8">
  <img src="/projects/dns-studio/app-result-light.png" alt="Illustration of a DNS Studio result: emotion distribution with sadness 23 percent, something else 18 percent, amusement 16 percent; art style with Pop Art 23 percent, Realism 19 percent, Expressionism 15 percent; and a written interpretation" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/dns-studio/app-result-dark.png" alt="Illustration of a DNS Studio result: emotion distribution with sadness 23 percent, something else 18 percent, amusement 16 percent; art style with Pop Art 23 percent, Realism 19 percent, Expressionism 15 percent; and a written interpretation" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">An illustration of a result in DNS Studio, redrawn from a real one.</figcaption>
</figure>

**Emotion distribution** shows the three strongest emotions. Each one is a small framed portrait, and the bigger the portrait, the higher the percentage.

**Art style** works the same way, with the three closest styles. Below them, one line describes the leading style. For Pop Art, it talks about graphic contrast and popular imagery.

The numbers can look low at first. In this example, sadness leads with 23%. But the percentages are shared between nine emotions, so an even split would give each about 11%. A result like this means the picture is emotionally mixed, and the app does not pretend otherwise.

### Interpretation: turning numbers into words

Percentages are useful, but nobody leaves a gallery saying "that was 23% sadness". The **Interpretation** feature turns the result into a short text. It names the leading emotion, mentions the second one when it is also strong, and connects them to what the detected style is known for.

In the example, sadness leads at 23%, "something else" follows at 18%, and the style points to graphic contrast and a direct visual rhythm.

The text is built from rules and prepared descriptions, not written by a language model. That keeps it fast, available offline, and always consistent with the numbers on screen. It also sets a limit: the Interpretation explains the **result**. It does not reveal the model's exact reasoning, and it is not the final word on the artwork. I see it as a conversation starter. You can agree with it, or look at the painting again and decide it is wrong.

From there, you can move on to the other two parts: restyle a picture of your own, or learn how to paint one layer by layer.

I like that order. You feel something, you make something, and then you learn how it was made.

## What I am taking with me

- **Look at every class, not just the average.** The best accuracy belonged to the least balanced model.
- **Disagreement can be data.** With soft labels, different opinions became something to learn from.
- **Suspicious improvements deserve a second look.** Especially your own.

If I continue this, I would start with more examples of the rare emotions, a single fixed split shared by every version from day one, and a proper side-by-side test against ResNet and newer networks.

I also have a confession. At first, I did not like working with image data. Computer vision was never really my thing.

This project changed that. Once the images were paintings, something I have loved since I was a child, I wanted to know why the model got confused, what it was looking at, and how to make it better. The same topics I used to avoid became easier to understand, and even fun.

So this is the lesson I will keep the longest: learning through something you already love can turn a subject you dislike into one you enjoy. If there is a topic you keep avoiding, try bringing it closer to your hobby. It worked for me.

## References

1. Achlioptas, P., Ovsjanikov, M., Haydarov, K., Elhoseiny, M., & Guibas, L. J. (2021). ArtEmis: Affective language for visual art. In *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)* (pp. 11569-11579). [CVF Open Access](https://openaccess.thecvf.com/content/CVPR2021/html/Achlioptas_ArtEmis_Affective_Language_for_Visual_Art_CVPR_2021_paper.html)
2. Caruana, R. (1997). Multitask learning. *Machine Learning, 28*, 41-75.
3. He, K., Zhang, X., Ren, S., & Sun, J. (2016). Deep residual learning for image recognition. In *Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition (CVPR)* (pp. 770-778). [arXiv:1512.03385](https://arxiv.org/abs/1512.03385)
4. Kullback, S., & Leibler, R. A. (1951). On information and sufficiency. *The Annals of Mathematical Statistics, 22*(1), 79-86.
5. Mohamed, Y., Abdelfattah, M., Alhuwaider, S., Li, F., Zhang, X., Church, K., & Elhoseiny, M. (2022). ArtELingo: A million emotion annotations of WikiArt with emphasis on diversity over language and culture. In *Proceedings of the 2022 Conference on Empirical Methods in Natural Language Processing (EMNLP)* (pp. 8770-8785). [arXiv:2211.10780](https://arxiv.org/abs/2211.10780)
6. Saleh, B., & Elgammal, A. (2016). Large-scale classification of fine-art paintings: Learning the right metric on the right feature. *International Journal for Digital Art History*, (2). [arXiv:1505.00855](https://arxiv.org/abs/1505.00855)
7. Selvaraju, R. R., Cogswell, M., Das, A., Vedantam, R., Parikh, D., & Batra, D. (2017). Grad-CAM: Visual explanations from deep networks via gradient-based localization. In *Proceedings of the IEEE International Conference on Computer Vision (ICCV)* (pp. 618-626). [arXiv:1610.02391](https://arxiv.org/abs/1610.02391)
8. Tan, M., & Le, Q. V. (2019). EfficientNet: Rethinking model scaling for convolutional neural networks. In *Proceedings of the 36th International Conference on Machine Learning* (PMLR 97, pp. 6105-6114). [PMLR](https://proceedings.mlr.press/v97/tan19a.html)
9. Tan, M., & Le, Q. V. (2021). EfficientNetV2: Smaller models and faster training. In *Proceedings of the 38th International Conference on Machine Learning* (PMLR 139, pp. 10096-10106). [PMLR](https://proceedings.mlr.press/v139/tan21a.html)
10. Vasu, P. K. A., Gabriel, J., Zhu, J., Tuzel, O., & Ranjan, A. (2023). MobileOne: An improved one millisecond mobile backbone. In *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)* (pp. 7907-7917). [arXiv:2206.04040](https://arxiv.org/abs/2206.04040)
11. Wightman, R., Touvron, H., & Jégou, H. (2021). *ResNet strikes back: An improved training procedure in timm*. [arXiv:2110.00476](https://arxiv.org/abs/2110.00476)
12. WikiArt. (n.d.). *WikiArt: Visual art encyclopedia*. [wikiart.org](https://www.wikiart.org/en/about)
13. Zhao, W., Zhou, D., Qiu, X., & Jiang, W. (2021). Compare the performance of the models in art classification. *PLoS ONE, 16*(3), e0248414. [doi:10.1371/journal.pone.0248414](https://doi.org/10.1371/journal.pone.0248414)
