---
title: "Lite Tracker: Consistent Multi-Object Tracking When the Frame Rate Drops"
description: A small, fast multi-object tracker that keeps one consistent ID per person when CCTV is processed at only 1 to 5 frames per second. Tested on hand-labelled warehouse clips and the MOT17 benchmark.
tags:
  - Computer Vision
  - Machine Learning
  - Research
date: 2026-11-30
featured: false
---

## Overview

This project came out of our time at the [Apple Developer Institute](/blog/apple-developer-institute), where the
three of us worked as a team with one of the institute's clients on a system that checks whether people in a warehouse
wear their safety helmet and vest, using the CCTV cameras that were already installed. Our exploration kept pulling us
toward one question: once a model finds a person in one frame, how do you know it is the same person in the next
frame?

That question turned out to be a whole field of its own, called multi-object tracking. We had worked with images before,
but objects that move, disappear behind things, and come back were new to us. This write-up is what we learned along
the way, and the small tracker we ended up building, which we call **Lite**.

The short version, as an animation:

<figure class="my-8">
  <video controls playsinline preload="metadata" poster="/projects/lite-tracker/poster.jpg" class="w-full rounded-xl border border-gray-100 dark:border-gray-800">
    <source src="/projects/lite-tracker/lite-tracker-explainer.mp4" type="video/mp4" />
    Your browser can't play this video.
  </video>
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">A one-minute tour of the tracker: what goes wrong without it, and the four ideas that keep each person's ID steady. Every frame and sound was generated with code.</figcaption>
</figure>

The real footage belongs to the client, so every picture in this post is either an illustration or a chart. The
numbers come from our own experiments.

### What the tracker had to handle

- **Few frames per second.** Twelve cameras share one machine, so each camera is only sampled 1 to 5 times a second.
  Between two samples, a walking person can move a long way across the image.
- **Things in the way.** Forklifts, racks, pallets, and other people hide workers all the time.
- **No face or appearance matching.** The brief ruled out identifying people, and everyone wears the same helmet and
  vest anyway, so the tracker could only use where boxes are and how they move.
- **A license that allows commercial use,** without buying an extra license.
- **Light enough** to run next to the detector on the same Mac without slowing it down.

## Why a detector is not enough

An object detector answers "there is a person here, in this frame". It has no memory. A tracker adds the missing piece:
"this person is the same one as before". Most trackers today follow the same recipe, called tracking-by-detection. Run a
detector on every frame, then link the new boxes to the tracks you already have [1].

For a safety system, that link matters more than it first seems. A violation is decided per person over a few seconds,
not per frame. If one person's ID changes halfway, two bad things can happen:

- **Double alerts.** The system thinks a new person appeared, so the same violation is reported again.
- **Missed alerts.** If the ID keeps breaking, no single track lives long enough to cross the time threshold, so a real
  violation never gets reported.

<figure class="my-8">
  <img src="/projects/lite-tracker/id-swap.jpg" alt="Two CCTV-style panels of the same scene. On the left, two workers crossing behind a forklift swap ID 1 and ID 2 and an alert bell rings. On the right, each worker keeps the same ID and a smooth trail." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:border-gray-800" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Two people cross behind a forklift. On the left, their IDs swap and the trails jump, which means repeated or missing alerts. On the right, the IDs hold.</figcaption>
</figure>

## What we tried first

We started with the well-known trackers instead of writing our own. ByteTrack [2], OC-SORT [3], and BoT-SORT [4] are all
strong on public benchmarks like MOT17 [5], and we also tried a variant that used a pose model (RTMPose [6]) to skip
people whose body was mostly hidden. Two things stood out.

**They are designed for full frame rates.** Most of them count time in frames. At 25 frames per second a person barely
moves between frames, so a box from the last frame overlaps the box in the next one. At 3 frames per second that overlap
often disappears, and the tracker starts a new ID for someone it was following a moment ago. On the warehouse clips,
one person could turn into dozens of IDs in a couple of minutes.

**The license of the code matters, not the paper.** The original repositories of these algorithms use permissive
licenses, but the convenient implementations we were testing came through a library licensed under AGPL-3.0, which does
not fit a closed commercial product without a paid license. Ideas and algorithms are free to reuse. Code is not.

| Tracker | Code we tested | License of that code | Fine for a closed product? |
|---|---|---|---|
| ByteTrack, OC-SORT, BoT-SORT | Ultralytics implementations | AGPL-3.0 | Only with a paid license |
| Lite (ours) | Written from scratch, uses only NumPy and SciPy | Our own code (BSD-3-Clause dependencies) | Yes |

So we wrote a small tracker ourselves, keeping the code original and borrowing only the ideas, each from a paper that is
credited below.

## How Lite works

Lite is a motion-only tracker. It never looks at what a person looks like, only at where their box is and how it is
moving. Every time a new frame is processed, it goes through six steps.

<figure class="my-8">
  <img src="/projects/lite-tracker/steps-light.png" alt="Six cards: clean up detections, predict where people go (SORT), match in two passes (ByteTrack), enlarge boxes to match (C-BIoU), remember lost people for 3 seconds, and be careful with new IDs." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/lite-tracker/steps-dark.png" alt="Six cards: clean up detections, predict where people go (SORT), match in two passes (ByteTrack), enlarge boxes to match (C-BIoU), remember lost people for 3 seconds, and be careful with new IDs." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">What Lite does with every frame. The tag on each card is the paper the idea comes from.</figcaption>
</figure>

### 1. Predict, then pair (from SORT)

The backbone is the classic SORT recipe [1]. Each track has a Kalman filter [7] that keeps an estimate of the box's
position and velocity. Before looking at the new detections, the filter predicts where each person should be now. Then
predicted boxes and detected boxes are paired up so the total overlap is as large as possible, using the Hungarian
algorithm [8].

Overlap is measured with intersection over union (IoU):

$$
\text{IoU}(A, B) = \frac{|A \cap B|}{|A \cup B|}
$$

The one change that matters most for CCTV is small: **Lite measures motion per second, not per frame.** The prediction
is

$$
\hat{x}_{t + \Delta t} = x_t + v \cdot \Delta t
$$

where $\Delta t$ is the real time since the last processed frame. If the frame rate drops from 5 to 3, or a frame gets
skipped, the prediction still lands in the right place. A frame-based tracker would quietly assume the same small step
every time.

### 2. Confident first, unsure second (from ByteTrack)

Detectors give every box a confidence score. The usual move is to throw away everything below a threshold, say 0.5. The
problem is that a half-hidden person often scores lower, so they vanish from the tracker exactly when they are hardest
to follow.

ByteTrack's idea [2] is to keep those low-score boxes, but use them carefully. Lite matches in two passes:

1. Detections scoring 0.5 or more are matched to tracks first.
2. Tracks that are still unmatched get a second chance with the unsure detections (0.1 to 0.5).

Unsure detections can keep an existing person alive, but they can never start a new ID on their own.

### 3. Enlarge boxes before matching (from C-BIoU)

At low frame rates, a person who walks quickly can move further than their own width between two samples. The old box
and the new box then have an IoU of zero, and the match fails. C-BIoU [9] fixes this by adding a buffer around both
boxes before measuring overlap. A box with width $w$ and height $h$ grows by a fraction $b$ on every side:

$$
(x, y, w, h) \rightarrow \big(x - b\,w,\; y - b\,h,\; (1 + 2b)\,w,\; (1 + 2b)\,h\big)
$$

Lite first tries a small buffer ($b = 0.1$), and then a larger one ($b = 0.4$) only for whatever is still unmatched. The
small buffer keeps crowded scenes precise; the large one catches the fast movers.

<figure class="my-8">
  <img src="/projects/lite-tracker/buffered-iou.jpg" alt="A worker jumps far between two choppy frames. The old and new boxes do not touch, but after enlarging both by 40% their dashed outlines overlap and the ID is kept." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:border-gray-800" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">At a low frame rate the two boxes don't touch. Enlarged by 40%, they overlap (blue band), so the person keeps ID 1.</figcaption>
</figure>

### 4. Remember people for a while

When someone walks behind a rack, their track is not deleted straight away. Lite keeps predicting where they are for up
to 3 seconds. If a detection shows up near that prediction in time, the old ID comes back. If not, the track is
retired.

### 5. Be careful with new IDs

A brand new ID is only created from a confident detection (0.55 or more), and it is only shown after the same box has
been seen twice. A single false detection, like a coat on a hook that looks like a person for one frame, never becomes
a "person" in the system.

### Optional: observation-centric fixes (from OC-SORT)

OC-SORT [3] adds two tricks for long gaps: re-estimating a track's motion from the last real observations instead of
the drifting Kalman guess (ORU), and trying to recover a lost track from its last observed position (OCR). We built
both into Lite as switches that a tuned mode can turn on. On the human-labelled clips the tuned mode did not beat the
defaults, so both stay off by default.

All of this runs in **under 1 ms per frame per camera** on a CPU, with no GPU and no extra model.

## How we measured it

Counting "how many IDs looked wrong" by eye does not scale, so we used the standard tracking metrics against clips where
people had been labelled by hand, frame by frame.

The main metric is **IDF1** [10]. It asks: for each real person, how much of the time was the tracker following them
with the *same* ID? It combines correctly identified detections (IDTP) with the misses on both sides:

$$
\text{IDF1} = \frac{2\,\text{IDTP}}{2\,\text{IDTP} + \text{IDFP} + \text{IDFN}}
$$

We also tracked **ID switches** (how often a person's ID changes) and **the number of IDs created** compared with the
real number of people. HOTA [11], which balances detection and association, and MOTA [12] were useful for cross-checks.

The test set was nine labelled clips with 52 people: four from the warehouse cameras and five external clips. Every
tracker received exactly the same detections from the same detector (D-FINE-N [13]), so the only thing that changed was
the tracker. To make sure the result was not specific to one warehouse, we repeated the comparison on the public MOT17
benchmark as well.

## Results

<figure class="my-8">
  <img src="/projects/lite-tracker/results-light.png" alt="Left: IDF1 against frames per second. Lite with default settings stays highest at 1, 3, and 5 fps, and the gap to ByteTrack is largest at 1 fps. Right: ID switches at 3 and 5 fps, lowest for Lite with defaults." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/lite-tracker/results-dark.png" alt="Left: IDF1 against frames per second. Lite with default settings stays highest at 1, 3, and 5 fps, and the gap to ByteTrack is largest at 1 fps. Right: ID switches at 3 and 5 fps, lowest for Lite with defaults." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Nine hand-labelled clips, 52 people, same detections for every tracker. Lite with its default settings is best at every frame rate measured.</figcaption>
</figure>

A few things stand out:

- **The lower the frame rate, the bigger the gap.** At 1 frame per second, Lite scores an IDF1 of 0.695 against 0.514
  for ByteTrack. At 3 and 5 fps the gap is smaller but still clear (0.751 vs 0.679, and 0.774 vs 0.724). That is the
  per-second motion model and the enlarged boxes doing their job.
- **Fewer ID switches.** 21 instead of 32 at 3 fps, and 24 instead of 42 at 5 fps.
- **The pose filter did not help tracking.** Using a pose model to decide who is visible enough sounded sensible, but
  that variant scored below plain ByteTrack at both frame rates.

<figure class="my-8">
  <img src="/projects/lite-tracker/ids-light.png" alt="Bar chart of IDs created for 52 real people at 3 fps: ByteTrack with pose gate 86, ByteTrack 82, Lite tuned 62, Lite with defaults 61." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/lite-tracker/ids-dark.png" alt="Bar chart of IDs created for 52 real people at 3 fps: ByteTrack with pose gate 86, ByteTrack 82, Lite tuned 62, Lite with defaults 61." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The ideal is one ID per person (52). Lite gets much closer than the alternatives.</figcaption>
</figure>

One result surprised us. The helmet-violation recall and false-alarm rate came out the same for all four trackers
(at 3 fps, a recall of 0.77 and a false-alarm rate of 0.028). The tracker does not change *whether* a violation is
seen. It changes how cleanly it is reported: one alert per person instead of a scatter of duplicates.

## Results on a public benchmark: MOT17

Nine clips are enough to see a trend, but they are private, so nobody else can check them. MOT17 [5] is the standard
public benchmark for multi-object tracking: street scenes with every person's ID labelled by hand. We used its seven
training videos (546 people in total) and ran each one with two sets of public detections that come with the
benchmark (FRCNN and SDP). That way every tracker gets exactly the same boxes, and only the tracking differs.

To mimic a busy CCTV server, we lowered the frame rate by skipping frames, from the native 14 to 30 fps down to 2 fps,
and scored only the frames that were processed. Lite was compared against ByteTrack, OC-SORT, and BoT-SORT at their
standard settings.

<figure class="my-8">
  <img src="/projects/lite-tracker/mot17-idf1-light.png" alt="Two line charts of IDF1 against frames per second on MOT17. On all seven videos, the trackers start level at the native frame rate and Lite with default settings stays highest as the rate drops to 2 fps. On the three fixed-camera videos, ByteTrack is slightly ahead at 10 fps and Lite leads at 3 and 2 fps." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/lite-tracker/mot17-idf1-dark.png" alt="Two line charts of IDF1 against frames per second on MOT17. On all seven videos, the trackers start level at the native frame rate and Lite with default settings stays highest as the rate drops to 2 fps. On the three fixed-camera videos, ByteTrack is slightly ahead at 10 fps and Lite leads at 3 and 2 fps." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">IDF1 on MOT17 as the frame rate drops. Same detections for every tracker.</figcaption>
</figure>

The picture matches the warehouse results:

- **At the native frame rate, everyone is level.** IDF1 sits between 0.59 and 0.61 for all trackers. Lite already
  switches IDs less often, though: 1,241 switches against 1,574 for ByteTrack, 1,615 for BoT-SORT, and 1,681 for
  OC-SORT.
- **As the frame rate drops, the gap opens.** At 5 fps Lite scores 0.574, against 0.539 for OC-SORT, 0.534 for
  ByteTrack, and 0.530 for BoT-SORT. At 2 fps it is 0.482 against roughly 0.45. HOTA, which also weighs how well people
  are detected, puts Lite first at every reduced frame rate too.
- **Fixed cameras are the closest match to CCTV.** On the three fixed-camera videos, ByteTrack is slightly ahead at
  10 fps (0.646 against 0.630), the trackers are level at 5 fps, and Lite pulls ahead at 3 and 2 fps (0.583 against
  about 0.56 at 2 fps).
- **It stays cheap.** Lite takes about 0.46 ms per frame, the same as ByteTrack and BoT-SORT, and about half of
  OC-SORT's 0.82 ms. For twelve cameras at 4 fps, that is around 22 ms of work per second.

Averages hide what an ID switch looks like, so here is one moment from a busy clip, processed at 5 fps. Red boxes mark
people whose ID has just changed.

<figure class="my-8">
  <img src="/projects/lite-tracker/mot17-04-comparison.jpg" alt="Six panels of the same busy street at night from MOT17-04: the original frame, the human labels, and the output of Lite, ByteTrack, OC-SORT, and BoT-SORT, with coloured ID boxes, short motion trails, and red boxes marking ID switches." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:border-gray-800" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">MOT17-04 at 5 fps. On a single crowded clip the four trackers are close; the difference shows up across all seven videos. Frames from the MOT17 dataset (MOTChallenge, CC BY-NC-SA 3.0).</figcaption>
</figure>

## Lessons from the experiments

### Tuning against the wrong target

Before we had human labels, we tuned Lite's settings to agree with the output of stronger reference trackers, which acted
as pseudo-labels. On that test, the tuned version looked great. On the human labels, it lost to the plain default
settings at both 3 and 5 fps (0.731 vs 0.751, and 0.715 vs 0.774). Tuning toward another model's answers teaches you
to copy that model, mistakes included.

MOT17 told the same story from another angle. We tuned both Lite and ByteTrack on half of the videos and scored them on
the other half, so no setting was judged on the videos it was chosen on. Neither tuned version beat its own defaults
(at 5 fps, HOTA 0.475 against 0.487 for Lite, and 0.447 against 0.453 for ByteTrack). So the defaults are now the
main mode, and the tuned mode is kept only for comparison.

### The detector is the bigger bottleneck

To see which part caused the remaining errors, we fed the tracker the hand-labelled boxes as if they came from a perfect
detector.

<figure class="my-8">
  <img src="/projects/lite-tracker/detector-vs-tracker-light.png" alt="Bar chart of Lite's IDF1 at 3 fps with different inputs: 0.957 with perfect detections, 0.743 with the real detector at score 0.5 and up, and 0.775 with the real detector from score 0.10." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/lite-tracker/detector-vs-tracker-dark.png" alt="Bar chart of Lite's IDF1 at 3 fps with different inputs: 0.957 with perfect detections, 0.743 with the real detector at score 0.5 and up, and 0.775 with the real detector from score 0.10." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Same tracker, different inputs. With perfect boxes, IDF1 jumps to 0.957, so most of the remaining errors start in detection.</figcaption>
</figure>

With perfect boxes, IDF1 jumps from 0.743 to 0.957. In the warehouse clips, almost every person the system lost was
actually detected, just with a score below 0.5. Forklift drivers sitting inside the cab were the classic case. So the next big
improvement is more likely to come from the detector than from a cleverer tracker.

### Low scores help, until they don't

Passing every person box from a score of 0.10 straight into the tracker raised IDF1 from 0.743 to 0.775 overall, and
from 0.786 to 0.869 on the clips with heavy occlusion. But on one clip it dropped from 0.785 to 0.731. Looking at the
video explained why: the handle of a hand pallet truck and the posts of a rack were being detected as people at low
scores, and the tracker happily kept them alive. It is now a switch that is off by default, until those false persons
can be filtered out.

## Limitations

- **No camera motion compensation.** Lite assumes a fixed camera, which suits CCTV but not handheld or moving footage.
- **Long occlusions still break IDs.** Without appearance matching, someone hidden for more than 3 seconds comes back
  with a new ID. That was a deliberate trade for privacy and speed.
- **A small warehouse test set.** Nine clips and 52 people are enough to see clear trends. MOT17 adds a public check,
  but it shows city streets, not warehouses.
- **Replayed video, not live streams.** The measurements used recorded clips played back through the pipeline.

## What we learned

This project changed how we think about video. A detector looks at a photo; a tracker has to reason about time, motion,
and what is probably happening behind the forklift. A few things we will carry into future work:

- **Measure time in seconds, not frames.** Real systems drop frames and change rates. Anything tied to the frame
  count breaks quietly.
- **Check the license of the code you run,** not just the license of the idea.
- **Get human labels early.** Our most confident conclusions before labelling were the ones that turned out wrong.
- **Look at the video, not only the score.** The pallet handle problem was obvious in ten seconds of footage and
  invisible in the averages.

## What's next

- Filter out tracks that never move, so the low-score input can be turned on safely.
- Test on live camera streams on site, not only replays.
- Try a light camera-motion correction so Lite also works on moving cameras.
- Compare against permissively licensed implementations of OC-SORT and BoT-SORT on the same labelled clips.

## References

1. Bewley, A., Ge, Z., Ott, L., Ramos, F., & Upcroft, B. (2016). Simple online and realtime tracking. *ICIP*.
   [arXiv:1602.00763](https://arxiv.org/abs/1602.00763)
2. Zhang, Y., et al. (2022). ByteTrack: Multi-object tracking by associating every detection box. *ECCV*.
   [arXiv:2110.06864](https://arxiv.org/abs/2110.06864)
3. Cao, J., Pang, J., Weng, X., Khirodkar, R., & Kitani, K. (2023). Observation-centric SORT: Rethinking SORT for robust
   multi-object tracking. *CVPR*. [arXiv:2203.14360](https://arxiv.org/abs/2203.14360)
4. Aharon, N., Orfaig, R., & Bobrovsky, B.-Z. (2022). BoT-SORT: Robust associations multi-pedestrian tracking.
   [arXiv:2206.14651](https://arxiv.org/abs/2206.14651)
5. Milan, A., Leal-Taixé, L., Reid, I., Roth, S., & Schindler, K. (2016). MOT16: A benchmark for multi-object tracking.
   [arXiv:1603.00831](https://arxiv.org/abs/1603.00831)
6. Jiang, T., et al. (2023). RTMPose: Real-time multi-person pose estimation based on MMPose.
   [arXiv:2303.07399](https://arxiv.org/abs/2303.07399)
7. Kalman, R. E. (1960). A new approach to linear filtering and prediction problems. *Journal of Basic Engineering,
   82*(1), 35-45.
8. Kuhn, H. W. (1955). The Hungarian method for the assignment problem. *Naval Research Logistics Quarterly, 2*(1-2),
   83-97.
9. Yang, F., Odashima, S., Masui, S., & Jiang, S. (2023). Hard to track objects with irregular motions and similar
   appearances? Make it easier by buffering the matching space. *WACV*. [arXiv:2211.14317](https://arxiv.org/abs/2211.14317)
10. Ristani, E., Solera, F., Zou, R., Cucchiara, R., & Tomasi, C. (2016). Performance measures and a data set for
    multi-target, multi-camera tracking. *ECCV Workshops*. [arXiv:1609.01775](https://arxiv.org/abs/1609.01775)
11. Luiten, J., et al. (2021). HOTA: A higher order metric for evaluating multi-object tracking. *International Journal
    of Computer Vision, 129*, 548-578. [arXiv:2009.07736](https://arxiv.org/abs/2009.07736)
12. Bernardin, K., & Stiefelhagen, R. (2008). Evaluating multiple object tracking performance: The CLEAR MOT metrics.
    *EURASIP Journal on Image and Video Processing*.
13. Peng, Y., et al. (2025). D-FINE: Redefine regression task in DETRs as fine-grained distribution refinement. *ICLR*.
    [arXiv:2410.13842](https://arxiv.org/abs/2410.13842)
