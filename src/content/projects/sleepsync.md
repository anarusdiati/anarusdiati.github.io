---
title: "Still Up? Building a Sleep Agent with iOS 27 and the New Siri"
description: "A story about late nights, a small AI model that lives on the phone, and teaching Siri a word it does not know"
tags:
  - Agentic AI
  - iOS
  - Siri
  - Human-Centered AI
date: 2026-10-01
featured: true
---

## Overview

Picture a Tuesday night. It is 11:40 PM, there is one more thing to finish, and the phone reminded you to go to bed more than an hour ago. You swiped it away. It never came back.

<figure class="my-8">
  <img src="/projects/sleepsync/desk-night-light.png" alt="A desk at 11:40 PM. A lamp and a laptop are still on, the city is dark outside, and a phone shows a message that says Still up?" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/desk-night-dark.png" alt="A desk at 11:40 PM. A lamp and a laptop are still on, the city is dark outside, and a phone shows a message that says Still up?" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">11:40 PM, one more thing to finish. This is the moment SleepSync was made for.</figcaption>
</figure>

**SleepSync** is an iPhone app for nights like this one. It looks at your recent sleep, tomorrow’s calendar, and the weather, then makes a plan for tonight. If you are still up when the plan says you should be asleep, it does not scold you. It makes a new plan.

My last project was a team effort. This one was individual, around one shared theme, **agentic AI**, and each of us was free to explore whatever we found interesting. I chose sleep, and gave myself one constraint: build it with Apple’s own tools, on the phone, with no server of mine behind it. The timing helped. **iOS 27** had just given Siri its biggest change in years, and I wanted to know what that meant for a small app like mine.

## One reminder, many kinds of nights

The iPhone already has a good sleep feature. You choose a bedtime, and it reminds you. For a regular week, that is enough.

But a fixed reminder assumes that every night is the same night. Overtime, a concert, a long drive home, or a flight at dawn all break that assumption.

<figure class="my-8">
  <img src="/projects/sleepsync/fixed-vs-real-light.png" alt="Three nights with the same 10 PM reminder. On a regular night it is just right. With overtime until 11:30 PM it is too early. Before an early flight it is too late" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/fixed-vs-real-dark.png" alt="Three nights with the same 10 PM reminder. On a regular night it is just right. With overtime until 11:30 PM it is too early. Before an early flight it is too late" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The reminder is not wrong. It just does not know what kind of night you are having.</figcaption>
</figure>

There is a good reason to care about the timing. A study of about 61,000 people in the UK found that how **regular** their sleep was predicted their risk of dying better than how **long** they slept [1]. It shows a link, not a cause, but it helped me choose what the app should aim for. Not a perfect eight hours. Just this:

> Help me go to bed at a steadier time, even on nights that don’t go to plan.

SleepSync does not replace Apple’s sleep features. It works next to them, for the nights they were not designed for.

## The first surprise: 46 empty nights

Before building anything clever, I checked what the app would really have to work with. I wrote a small test app that did one thing: read my own sleep records from Apple Health.

Out of 60 nights, it found **14**.

<figure class="my-8">
  <img src="/projects/sleepsync/sparse-nights-light.png" alt="Sixty circles, one for each night. Fourteen are filled in with a moon, and forty-six are empty" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/sparse-nights-dark.png" alt="Sixty circles, one for each night. Fourteen are filled in with a moon, and forty-six are empty" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Two months of my sleep, according to my phone. The total is real. The positions of the filled nights are only illustrative.</figcaption>
</figure>

I use a smart band that sends its data to Apple Health, and it does not always arrive. That changed the project early. An app that opens with “Here is how you slept last night” would have had nothing to say on three mornings out of four.

So SleepSync learned two habits. It compares you with your **last seven recorded nights**, however far apart they are. And a missing night is treated as missing, never as zero hours of sleep.

## What makes it an agent?

A normal app waits for a tap. A chatbot waits for a question. An **agent** is given a goal and works toward it in a loop: look at the situation, decide, act, check what happened, and adjust [2].

For SleepSync, one turn of the loop is one night:

<figure class="my-8">
  <img src="/projects/sleepsync/agent-loop-light.png" alt="A loop of six steps: observe, decide, ask, act, check, adapt, and back to observe" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/agent-loop-dark.png" alt="A loop of six steps: observe, decide, ask, act, check, adapt, and back to observe" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">One night with SleepSync. The highlighted step is where the AI model makes a choice.</figcaption>
</figure>

The last two steps are easy to skip, and they matter most. The app checks that a reminder was really scheduled before it says so. It also compares each plan with the time you actually fell asleep, when there is a record, so that plans that worked for you are more likely to be chosen again.

## A small brain in your pocket

The model that makes the choice is the one that comes with Apple Intelligence. Apps can use it through a framework called **Foundation Models**. It runs on the iPhone itself, so sleep data does not have to leave the phone. The one thing the app sends out is an approximate, city-level location, to get the weather forecast.

It is also a small model, and working with it felt less like giving orders and more like getting to know a new colleague. It taught me a few things quickly:

- **It invents things to fill a gap.** I offered it a reminder at 21:24, and it wrote 21:54. Close, confident, and wrong.
- **It is eager to please.** When a form had an empty box for a suggestion, it filled the box, even on nights when nothing needed suggesting.
- **It only spoke some languages.** My first instructions were in Indonesian. It refused immediately, so everything it reads is now in English.
- **It has a short memory.** Instructions, data, and answer all share 4,096 tokens (pieces of words) [3]. My instructions went from 500 tokens to 168.

My first reaction was to write stricter instructions. What worked better was to **take the risky decisions away from it**. If something can be written as a rule, ordinary code does it. The model is kept for judgment.

<figure class="my-8">
  <img src="/projects/sleepsync/who-decides-light.png" alt="Four steps. Swift does the math and writes a menu of options. The model picks one and explains why. A checker rejects anything it cannot verify. You see one clear plan. If a check fails, a ready-made sentence takes over" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/who-decides-dark.png" alt="Four steps. Swift does the math and writes a menu of options. The model picks one and explains why. A checker rejects anything it cannot verify. You see one clear plan. If a check fails, a ready-made sentence takes over" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The model never does the math. It chooses from a short menu, and its answer is checked before you see it.</figcaption>
</figure>

Think of a restaurant with a menu that changes every night. Swift, the programming language behind the app, writes tonight’s menu. If you have an early meeting tomorrow, “Early night” is on it. If nothing keeps you busy this evening, “Late night” is not. The model picks one dish and explains the choice in one sentence. A checker then compares every number in that sentence with the real data.

If anything looks wrong, or if the phone has no Apple Intelligence, a ready-made sentence takes over. The plan is still correct. It just sounds a little less personal.

## Meeting the new Siri

Now back to that desk at 11:40 PM. Nobody in the middle of work wants to open an app, find a tab, and move a slider. But saying one sentence out loud is easy. That is why Siri became the part of this project I was most curious about.

In iOS 27, Siri gained three abilities that matter to app makers [4]:

<figure class="my-8">
  <img src="/projects/sleepsync/siri-three-light.png" alt="Three cards. Siri knows your content and can answer from it, takes action in an app for you, and sees the screen so it understands words like this and that" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/siri-three-dark.png" alt="Three cards. Siri knows your content and can answer from it, takes action in an app for you, and sees the screen so it understands words like this and that" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">What the new Siri can do with apps, in three small conversations.</figcaption>
</figure>

All three are built on **App Intents**, Apple’s way for an app to say “here is what I can do”. If you have read about AI agents, this may sound familiar. An intent is a **tool**, and Siri is an assistant that can pick it up.

### There is no word for sleep

For Siri to understand a request in your own words, it helps if it already knows the topic. Apple provides a set of ready-made topics for this, called **App Schemas** [5]. A mail app can say “this is an email draft”, and Siri knows what people usually mean by that.

So I looked for sleep.

<figure class="my-8">
  <img src="/projects/sleepsync/siri-topics-light.png" alt="Thirteen topics that Siri understands, such as calendar, clock, mail, and reminders. Sleep is not among them, so SleepSync uses an App Shortcut: Plan my night with SleepSync" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/siri-topics-dark.png" alt="Thirteen topics that Siri understands, such as calendar, clock, mail, and reminders. Sleep is not among them, so SleepSync uses an App Shortcut: Plan my night with SleepSync" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The topics Apple lists for Siri and Apple Intelligence at the time of writing. Sleep is not one of them.</figcaption>
</figure>

It is not there. Neither is health. Clock and Reminders come close, but “set an alarm” is not the same as “plan my night”. Developers of other apps have been asking Apple the same question on its forums: what if my app does not fit any of the topics [6]?

SleepSync goes through another door, called **App Shortcuts**. The app teaches Siri a few exact phrases, and each one includes the app’s name. Simplified, it looks like this:

```swift
AppShortcut(
    intent: WorkingLateIntent(),
    phrases: ["I'm working late tonight in \(.applicationName)"],
    shortTitle: "Working late",
    systemImageName: "moon.stars"
)
```

It is less magical than free conversation, because you have to remember the phrase. In return, it is predictable. At midnight, I think that is a fair trade.

### “I’m working late tonight”

This is the phrase I care about most, because it is the reason the app exists. It is also where I learned that a voice conversation needs design, just like a screen does.

My first idea was simple: Siri hears the phrase and moves the reminder. But moves it to when? If Siri asks, a tired person has to do the math. If Siri guesses, it may guess wrong. So it does a bit of both. It suggests a time, and lets you change it.

<figure class="my-8">
  <img src="/projects/sleepsync/siri-late-light.png" alt="Three short conversations. Siri suggests 11:30 PM and offers two choices. The user picks 1 AM and the reminder moves. The user says 7 AM, and Siri refuses because the wake-up time is 6 AM" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/siri-late-dark.png" alt="Three short conversations. Siri suggests 11:30 PM and offers two choices. The user picks 1 AM and the reminder moves. The user says 7 AM, and Siri refuses because the wake-up time is 6 AM" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The same phrase, three possible turns. The wording is shortened here.</figcaption>
</figure>

You can say it again an hour later, and the plan moves again. The one thing it will not accept is a finish time after your wake-up time. An assistant that agrees to everything is not really helping.

### Quick answers and slow ones

Silence feels much longer in a voice conversation than on a screen. That split SleepSync’s Siri features into two groups.

<figure class="my-8">
  <img src="/projects/sleepsync/fast-slow-light.png" alt="Two questions. Did I sleep well last night is answered right away without an AI model. Check my week starts a short investigation, and the answer arrives later as a notification" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/fast-slow-dark.png" alt="Two questions. Did I sleep well last night is answered right away without an AI model. Check my week starts a short investigation, and the answer arrives later as a notification" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Two questions, two speeds. The app’s name is left out of the phrases to save space.</figcaption>
</figure>

**“Did I sleep well last night?”** needs facts, not creativity. The code already has the numbers, so it fills in a sentence and Siri answers right away. No AI model is involved at all.

**“Check my week”** is different. Here the model works like a small detective. It looks at your sleep, notices something, checks how busy your calendar was, and decides where to look next, in two to four steps. It sees only the times of your events, never their titles. That takes too long for a conversation, so Siri says it is checking, and the result arrives as a notification.

This was a useful lesson about agents in general. **The most agentic feature is not always the best one to say out loud.**

### One brain, many doors

Siri has no special logic of its own. A tap on the screen, a button on a notification, and a sentence to Siri all lead to the same planner. If you change your plan by voice, the app shows the new plan too. Anything that schedules a reminder through Siri asks for your confirmation first.

## Still up?

Plans fail. At that desk, the plan said 10:30 PM, and it is now well past that.

SleepSync cannot see whether you are awake. iOS does not let an app watch you all night, and that is a good thing. But small signals are enough. If you open the app, tap a notification, or talk to it through Siri after your planned bedtime, you are clearly not asleep.

<figure class="my-8">
  <img src="/projects/sleepsync/still-up-light.png" alt="The first plan has wind-down at 10:00, asleep at 10:30 and wake-up at 6:00. After the app is opened at 11:40 PM, the new plan has wind-down at 11:55, asleep at 12:25 and the same wake-up time" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/still-up-dark.png" alt="The first plan has wind-down at 10:00, asleep at 10:30 and wake-up at 6:00. After the app is opened at 11:40 PM, the new plan has wind-down at 11:55, asleep at 12:25 and the same wake-up time" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The plan moves to fit the night. The wake-up time stays, unless tomorrow morning has room for a little more sleep.</figcaption>
</figure>

The new plan comes without a lecture. There are no scores, no streaks, and no red numbers in SleepSync, and the checker also rejects sentences that praise or blame. Nobody falls asleep faster by being scolded.

## How much should it do without asking?

In the first versions, nothing happened without a tap. That was safe, and it had a flaw: on the nights you most need help, you are too busy to tap. An assistant that needs approval every evening becomes one more thing to do every evening.

So you decide once how much to hand over, and you can change your mind at any time.

<figure class="my-8">
  <img src="/projects/sleepsync/autonomy-light.png" alt="Three levels: ask me each night, ask me in the evening, and handle it for me. A separate switch, also manage the room, controls the lights and AC" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/autonomy-dark.png" alt="Three levels: ask me each night, ask me in the evening, and handle it for me. A separate switch, also manage the room, controls the lights and AC" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Three levels of trust, and a separate one for the room.</figcaption>
</figure>

The room is a separate question on purpose. A reminder you did not want is a small annoyance. An air conditioner that changes by itself while you sleep is something else. Being trusted with one does not mean being trusted with the other.

### A bedroom that isn’t there

I wanted to see the agent act on something more physical than a notification. I did not have a smart bedroom, so I built one. **Bedroom** is a small Mac app with a virtual room: a lamp, an AC, and the weather outside the window.

<figure class="my-8">
  <img src="/projects/sleepsync/bedroom-light.png" alt="An iPhone sends tonight’s plan to a Mac app. In the virtual room the light dims at 10 PM, goes off at 10:30 PM, and the AC goes up one degree at 2 AM. The Mac reports back when each step is done" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/sleepsync/bedroom-dark.png" alt="An iPhone sends tonight’s plan to a Mac app. In the virtual room the light dims at 10 PM, goes off at 10:30 PM, and the AC goes up one degree at 2 AM. The Mac reports back when each step is done" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The phone sends the plan once. The room follows it, and confirms each step.</figcaption>
</figure>

The phone and the Mac find each other on the same network. The plan contains only simple steps, such as “light at 30%” or “AC at 26°C”, which are things real smart-home devices understand too. Moving to a real bedroom should mean connecting real devices, not redesigning the agent.

## The version I threw away

It would be nice to say that this all came together in a straight line. It did not.

After twenty rounds of adding features, SleepSync had five tabs, more than 15,000 lines of code, and an answer to questions nobody had asked. Each feature made sense alone. Together, they were tiring to use, which is a strange quality for an app about rest.

So I went back to the one sentence it was supposed to be about, and rebuilt around it. Today, the main screen shows two things: tonight’s plan and tonight’s room. Much of what I had built is gone, and I do not miss it.

## What it can’t do yet

- **It depends on your data.** With few sleep records, its idea of “usual” is only a rough guess.
- **It can be silenced.** If a Focus mode is on, reminders may stay quiet unless you allow the app.
- **It cannot work all night.** It updates the plan when the app is opened or when you respond, not continuously in the background.
- **The room is a simulation.** No real lamp has been dimmed yet.
- **It needs more nights.** The newest parts have been tested far less than I would like, and mostly by one person: me.

iOS 27 also brings tools I have not used here yet. One is a framework for **testing Siri features** without speaking to the phone, and another is for **measuring how an AI feature behaves** across many situations [7]. For an app that is supposed to work while its maker is asleep, both sound like the right next step.

## What the nights taught me

I expected the hard part of agentic AI to be making the model smarter. Most of the work was deciding **what it should not do**: not the math, not the clock, not the final word.

I also expected Siri to be a voice button for an app that already existed. It turned out to be the best test of the idea. If a feature cannot be explained in one spoken sentence, or answered in one, it may not be clear enough yet.

And the last lesson is about the goal itself. Many apps are built to keep you looking at them. The best night for SleepSync is the one where you see a single reminder, put the phone down, and forget that it exists.

*SleepSync is a personal learning project. It is not a medical app and does not give medical advice.*

## References

1. Windred, D. P., Burns, A. C., Lane, J. M., Saxena, R., Rutter, M. K., Cain, S. W., & Phillips, A. J. K. (2024). Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. *Sleep, 47*(1). [PubMed Central](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10782501/)
2. Yao, S., Zhao, J., Yu, D., Du, N., Shafran, I., Narasimhan, K., & Cao, Y. (2023). ReAct: Synergizing reasoning and acting in language models. In *International Conference on Learning Representations*. [arXiv:2210.03629](https://arxiv.org/abs/2210.03629)
3. Apple. *Managing the context window*. Foundation Models documentation. [developer.apple.com](https://developer.apple.com/documentation/foundationmodels/managing-the-context-window)
4. Apple. (2026). *Build intelligent Siri experiences with App Schemas*. WWDC26, session 240. [developer.apple.com](https://developer.apple.com/videos/play/wwdc2026/240/)
5. Apple. *App schema domains*. App Intents documentation. [developer.apple.com](https://developer.apple.com/documentation/appintents/app-schema-domains)
6. Apple Developer Forums. (2026). *Confused about App Intents integration in iOS27*. [developer.apple.com](https://developer.apple.com/forums/thread/829586)
7. Apple. (2026). *What’s new in iOS 27*. WWDC26 guide. [developer.apple.com](https://developer.apple.com/wwdc26/guides/ios/)
