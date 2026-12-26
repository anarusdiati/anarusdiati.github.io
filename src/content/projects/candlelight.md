---
title: "Candlelight: Teaching a Dungeon Master's Assistant Where to Cut the Book"
description: A macOS assistant for Dungeon Masters, and what building it taught me about choosing a chunking method for RAG.
tags:
  - NLP
  - RAG
  - Machine Learning
  - Human-Centered AI
date: 2026-06-15
featured: true
---

## Overview

Picture a game night. Friends around a table, dice everywhere, and one person behind a cardboard screen running the whole world. Someone asks, "Wait, what is in this room again?" Everyone looks at the person behind the screen. That person looks at the book. The book has the answer, somewhere.

Have you ever searched a long document for one sentence while people waited for you? Then you know that silence.

This project started at the Apple Developer Institute for AIML, where teams were formed around shared interests. Last time, mine was art. This time it was **board games**. Celine, Nicholas, and I shared that interest, and it led us to one of the most famous tabletop games of all: Dungeons & Dragons.

### A game that has been running since 1974

**Dungeons & Dragons**, or D&D, was created in the United States by Gary Gygax and Dave Arneson. It went on sale in January 1974, with a first run of 1,000 copies put together by hand in Gygax's basement [1].

There is no board to win on. Each player creates one character, such as a fighter or a wizard. One person takes a different job: the **Dungeon Master**, or DM. The DM describes the scene, the players say what their characters do, and the DM decides what happens next. When the result is uncertain, someone rolls the dice [2].

<figure class="my-8">
  <img src="/projects/candlelight/game-table-light.png" alt="Illustration of a D&D table seen from above. The Dungeon Master sits behind a screen with a book and notes, thinking: which page was that on again? Around the table are a rogue, a cleric, a fighter, and a wizard, with character sheets, dice, a map with small figures, and a lit candle. The rogue says: I open the door, what do I see?" loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/game-table-dark.png" alt="Illustration of a D&D table seen from above. The Dungeon Master sits behind a screen with a book and notes, thinking: which page was that on again? Around the table are a rogue, a cleric, a fighter, and a wizard, with character sheets, dice, a map with small figures, and a lit candle. The rogue says: I open the door, what do I see?" loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">A typical Dungeons &amp; Dragons table seen from above, with the Dungeon Master and four players.</figcaption>
</figure>

So the players each carry one character. The DM carries everyone else: every monster, every shopkeeper, every locked door.

### The hard part of sitting behind the screen

Many DMs run a published adventure, which means a book full of rooms, secrets, and rules that depend on each other. And the players never open the doors in the order the book expects.

The community has talked about this for a long time:

- On Reddit's r/DMAcademy, a new DM described preparing carefully and taking notes, and then still searching through the whole module once the session began [3].
- On the Paizo forums, a long-time DM asked how to memorize an adventure well enough to stop looking up room descriptions in the middle of the game [4].
- A blogger with advice on running sessions named the DM flipping through a rulebook as one of the biggest things that slow a game down [5].

New or experienced, the struggle is the same. You have to remember a lot, and you have to be fast.

### Why we called it Candlelight

**Candlelight** is the name of our app, and it is also the idea behind it. Think of a candle on a dark table. It does not walk the path for you. It only lights enough of it to take the next step.

That is what we hoped to give the DM: a small light while guiding the story. The DM still leads the game. Candlelight helps them see what is on the page.

The app runs on macOS and covers one adventure, "The Joy of Extradimensional Spaces", the first chapter of *Candlekeep Mysteries* [6]. You ask a question in plain words. It answers from the book, or suggests a few ways the scene could continue.

<figure class="my-8">
  <img src="/projects/candlelight/app-chat-light.png" alt="Illustration of the Candlelight macOS chat window. The question about the puzzle book with the letter T gets a one-sentence answer: on the middle table in M11. The question about the pantry gets three scenario cards: one from the book and two labeled homebrew." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/app-chat-dark.png" alt="Illustration of the Candlelight macOS chat window. The question about the puzzle book with the letter T gets a one-sentence answer: on the middle table in M11. The question about the pantry gets three scenario cards: one from the book and two labeled homebrew." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The Candlelight chat on macOS: a short answer to a factual question, and scenario cards for a situation at the table.</figcaption>
</figure>

Under the hood it uses **retrieval-augmented generation (RAG)** [7]: first search the book for the relevant passages, then let a language model write an answer from what was found. The model is only as good as the passages it receives.

That is where my part comes in. My main contribution was the **chunking**: deciding how the book gets cut into the pieces, called chunks, that the search can return. It sounds like the boring step. It is where most of my time went.

<figure class="my-8">
  <img src="/projects/candlelight/pipeline-light.png" alt="Eight steps: PDF in with 9 pages, clean, read the design, build the tree, add context, 115 chunks out, search, answer. Steps 2 to 6 are highlighted as the chunking work." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/pipeline-dark.png" alt="Eight steps: PDF in with 9 pages, clean, read the design, build the tree, add context, 115 chunks out, search, answer. Steps 2 to 6 are highlighted as the chunking work." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Overview of the Candlelight pipeline, from the PDF to the answer. The highlighted steps are the chunking work.</figcaption>
</figure>

The rest of this post follows the chunks: what the page looks like, the ways I tried to cut it, how the colored boxes became entities of their own, and how we tested the result. Near the end there is also a [small guide](#a-small-guide-to-choosing-your-own-cut) for choosing a chunking method for your own documents.

## Meet the data: nine pages that are not just text

The source is a nine-page PDF of one chapter. It describes a magical mansion with 19 numbered rooms, M1 to M19, plus the story before and after it. In total it holds about 5,700 words.

Nine pages sounds small. But a single page can hold a room description, a box to read aloud, a monster's statistics, a hidden treasure, and a sidebar with advice, spread over two columns. Your eyes separate them in a second. A program that extracts plain text sees one long stream.

The text layer was also messy, with small scanning mistakes. Room M13 sometimes appeared as `Ml3`, with the letter l. The dice roll `6d10` became `6dl0`. For a human that is a shrug. For a keyword search, `Ml3` and `M13` are simply different words.

One note on rights: the book belongs to its publisher, so this post does not include its pages or its passages. The page drawings below are my own simplified versions.

## Turning colored boxes into entities

This is the core of my chunker. The book's designers had already separated the content, with color and type. The PDF just does not say so in words.

<figure class="my-8">
  <img src="/projects/candlelight/page-signals-light.png" alt="Four visual signals and how many blocks each one found: pink-mauve box is read-aloud text, 17. Cream box with Armor Class is a monster stat block, 3. Cream box without it is a sidebar, 2. Bold italic opening is a named topic, 20." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/page-signals-dark.png" alt="Four visual signals and how many blocks each one found: pink-mauve box is read-aloud text, 17. Cream box with Armor Class is a monster stat block, 3. Cream box without it is a sidebar, 2. Bold italic opening is a named topic, 20." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Visual signals on the page and the type of block each one marks, with how many were found in the chapter.</figcaption>
</figure>

A pink-mauve box is always something the DM reads to the players. A cream box is either a monster or a sidebar, and the words "Armor Class" (how hard a creature is to hit) tell them apart. A paragraph opening in bold italic introduces something with a name, such as a treasure or a secret door.

So I stopped treating the PDF as text and started treating it as a **picture with text on top**. It works in four steps.

<figure class="my-8">
  <img src="/projects/candlelight/color-to-entity-light.png" alt="Four steps. Sample the pixels behind each line. Name the color: mauve 95 lines, cream 129 lines, paper 563 lines. Group neighboring lines with the same color. Make it an entity with type read_aloud, parent room_m8, page 22, 50 words." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/color-to-entity-dark.png" alt="Four steps. Sample the pixels behind each line. Name the color: mauve 95 lines, cream 129 lines, paper 563 lines. Group neighboring lines with the same color. Make it an entity with type read_aloud, parent room_m8, page 22, 50 words." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The four steps that turn a colored box in the PDF into a chunk of its own.</figcaption>
</figure>

**1. Sample.** PyMuPDF [8] gives every line of text with its font, size, and position. I render the page as an image and look at the pixels behind each line. The letters themselves are dark and would spoil the color, so only the brightest quarter of the pixels counts.

**2. Name the color.** The average color then goes through a small set of rules:

```python
def background(r, g, b):
    brightness = (r + g + b) / 3
    # pink-mauve box: text to read aloud
    if (r - g) >= 8 and (b - g) >= -7 and brightness < 212:
        return "mauve"
    # warm cream box: monster stats or sidebar
    if (g - b) >= 12 and (r - b) >= 18 and (r - g) >= 6 and brightness >= 183:
        return "cream"
    return "paper"
```

The rules compare the channels with each other instead of looking for one exact color. That matters, because a printed page is never one exact color. The mauve lines, for example, range from about (191, 173, 176) to (204, 183, 186).

**3. Group.** Neighboring lines with the same color belong to the same box. If one cream box contains "Armor Class" twice, it holds two monsters, and it is split at the second creature's name.

**4. Make it an entity.** The box leaves the text of the room and becomes a chunk of its own, with a type, a parent, and a page number.

There is no machine learning in these steps. They are fast, they give the same result every time, and when they are wrong I can see why. In this chapter they found 17 read-aloud boxes, 3 monsters, and 2 sidebars, plus 20 named topics from the bold italic text.

## A chunk inside a chunk

A box on its own has a problem. "The buffet contains silverware" is a fine sentence, but which buffet, in which room?

So the chunks are **nested**. The adventure is the root. Inside it are sections, inside those are rooms, and inside each room are the boxes and topics. The room is the **parent**, and the pieces inside it are its **children**.

<figure class="my-8">
  <img src="/projects/candlelight/nested-chunks-light.png" alt="Nested boxes: Adventure contains Fistandia's Mansion, which contains Encounter Locations, which contains M8 Dining Room with 23 words of its own and three children: room description 50 words, Mimic Chair 93 words, Treasure 16 words." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/nested-chunks-dark.png" alt="Nested boxes: Adventure contains Fistandia's Mansion, which contains Encounter Locations, which contains M8 Dining Room with 23 words of its own and three children: room description 50 words, Mimic Chair 93 words, Treasure 16 words." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">An example of nested chunks: the branch for one room, from the adventure root down to its children.</figcaption>
</figure>

If you like brackets, the same branch looks like this, with every pair of parentheses holding the children of the name before it:

```plain
Adventure (
  Fistandia's Mansion (
    Encounter Locations (
      M8. Dining Room ( Room description, Mimic Chair, Treasure )
    )
  )
)
```

Each chunk stores its `parent_id`, its `child_ids`, its full path, and its page. The treasure is only 16 words long, but it still knows it belongs to the dining room. And a search can also ask for just one type, for example only the read-aloud boxes.

A DM rarely asks for a whole room. They ask for one thing in it. That is where small pieces pay off:

<figure class="my-8">
  <img src="/projects/candlelight/answer-size-light.png" alt="Words in the chunk that holds the answer, section versus typed piece. Dining room treasure: 182 versus 16. Puzzle book with the letter T: 213 versus 20. Bedroom read-aloud: 197 versus 59. Animated broom stats: 538 versus 164." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/answer-size-dark.png" alt="Words in the chunk that holds the answer, section versus typed piece. Dining room treasure: 182 versus 16. Puzzle book with the letter T: 213 versus 20. Bedroom read-aloud: 197 versus 59. Animated broom stats: 538 versus 164." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Size of the chunk that holds the answer, chunked by heading versus typed pieces, for four example questions.</figcaption>
</figure>

## The chunking methods I compared

There are many ways to cut a text. These are the five I compared on this chapter.

<figure class="my-8">
  <img src="/projects/candlelight/chunking-methods-light.png" alt="Five sketches of the same page. Fixed-size and semantic cuts run through the colored boxes. By heading keeps the whole room together. Entity-based makes three groups. Hierarchical and typed frames every block separately." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/chunking-methods-dark.png" alt="Five sketches of the same page. Fixed-size and semantic cuts run through the colored boxes. By heading keeps the whole room together. Entity-based makes three groups. Hierarchical and typed frames every block separately." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Five chunking methods applied to the same simplified page.</figcaption>
</figure>

- **Fixed-size.** Count words and cut. It is the simplest method, and it never looks at the content.
- **Semantic.** Turn each sentence into numbers that represent its meaning, and cut where two neighbors differ a lot. It sounds like the smart choice, although a study by Qu and colleagues found that its gains over fixed-size cuts are not consistent [9].
- **By heading.** One section or room becomes one chunk. This was my v3: 30 chunks, 189 words on average, and up to 538 words in one room that carried two full monsters.
- **Hierarchical and typed.** The nested tree from the last section. This was my v4: 71 chunks, 80 words on average.
- **Entity-based.** One record per game object, such as a character, an item, or a puzzle. A teammate had been building this kind of record from the same book. In v6 we merged it with my tree under one rule: **one entity, one record**, and no text stored twice.

The merge also introduced a quiet bug. Two monsters printed one after the other, a swarm of books and a broom, were fused into a single 374-word chunk. Nothing crashed. The only trace was a monster count that dropped from three to two. That is why the "two Armor Classes" rule from earlier exists.

**v8** is the version inside the app. It keeps the hierarchical tree and adds what the entity records did well. It has 115 chunks:

- **71** are cut directly from the page.
- **8** are assembled by code: seven character profiles, which collect the sentences about a person from across the chapter, and one root record.
- **36** are written by hand: key puzzles, items, clues, and encounters whose details are scattered over several rooms.

## A mini test: asking the book questions

Which cut is best? Opinions are cheap here, so I made a small test. I wrote questions a DM might really ask, and noted for each one which chunk holds the answer. The first set had only 14 questions.

It later grew to **160**, in three levels. An AI assistant helped at that stage: it added and corrected some questions, and drafted the reference answers. Here are a few of them:

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Level | Example question | What it needs |
|---|---|---|
| Easy (100) | "Who is Fistandia?" | One character |
| Easy | "What supplies are stored in the pantry (M7)?" | One room |
| Medium (41) | "Which creatures in the mansion are animated constructs?" | Several rooms |
| Medium | "My players want to befriend the faerie dragons and bring them along as companions." | A fact, plus judgment |
| Hard (19) | "My players want to burn down the library. What should happen next?" | Improvising within the story |
| Hard | "The party is stuck and can't solve the mystery. How can I give them clues without making it too obvious?" | The whole adventure |

</div>

Which of these would you have to look up?

### The number I had to take back

In my first write-up of this project, I said that better chunking raised the search score from 0.29 to 0.89. That was not right.

The score was MRR (mean reciprocal rank), which rewards putting the right result near the top: 1.0 means always first. Both numbers were real. But when I went back to my own notes, both had been measured on the **same v4 chunks**, with those first 14 questions. What changed between them was the search method: plain word counting against BM25 [10], a classic keyword ranking that stops long texts from winning just because they are long.

So it was a result about search. It said nothing about chunking.

### The fair test

For this post I ran the comparison again, with one rule: same book, same questions, same keyword search. **Only the cut changes.**

I used the 156 questions that point to at least one passage taken directly from the page. Then, following the idea of scoring retrieved text piece by piece instead of counting whole documents [11], I measured one thing: of the words that answer the question, how many are found within the first 500 words retrieved?

<figure class="my-8">
  <img src="/projects/candlelight/chunking-comparison-light.png" alt="Evidence found in the first 500 words: semantic 51%, fixed 80 words 54%, fixed 200 words 60%, by heading 63%, entity-based 68%, hierarchical and typed 70%." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/chunking-comparison-dark.png" alt="Evidence found in the first 500 words: semantic 51%, fixed 80 words 54%, fixed 200 words 60%, by heading 63%, entity-based 68%, hierarchical and typed 70%." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Share of the needed evidence found in the first 500 retrieved words, by chunking method (156 questions).</figcaption>
</figure>

Three things stood out:

- **Small is not the secret.** Cutting every 80 words gives pieces with the same average size as my tree, and it reached only 54%. It kept just 4 of the 22 colored boxes in one piece.
- **Semantic chunking struggled with this page.** It reached 51%. An adventure jumps between topics by design, so a shift in meaning does not always mark the edge of a box. Not one of the 22 boxes came out as a chunk of its own. (I used simple word vectors here, so a stronger model may do better.)
- **A piece needs its name.** With only their own text, the typed pieces reached 62%. Indexed together with their title and the name of their parent, they reached 70%.

The entity-based version came close, at 68%. With a test this small, I would not call that a real difference. A much larger study of 36 chunking methods points the same way: cutting by content beats cutting by length [12].

### When does it matter most?

<figure class="my-8">
  <img src="/projects/candlelight/reading-budget-light.png" alt="Evidence found at 150, 250, 500, and 1,000 words. Hierarchical: 52%, 59%, 70%, 82%. By heading: 34%, 50%, 63%, 81%. Fixed 200 words: 27%, 40%, 60%, 72%." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/reading-budget-dark.png" alt="Evidence found at 150, 250, 500, and 1,000 words. Hierarchical: 52%, 59%, 70%, 82%. By heading: 34%, 50%, 63%, 81%. Fixed 200 words: 27%, 40%, 60%, 72%." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Share of the needed evidence found as the reading budget grows from 150 to 1,000 words.</figcaption>
</figure>

If the model may read only 150 words, the hierarchical pieces find 52% of the evidence and full sections find 34%. With 1,000 words, the two are practically tied.

The same story shows up in the top five results. Full sections found 83% of the evidence and hierarchical pieces 81%, a gap small enough to be chance. But the sections needed 1,186 words to do it, and the pieces needed 647. **About the same evidence, with 45% less to read.**

The gain is more modest than the jump I first reported. This time, though, it comes from the chunking itself, and anyone can trace how it was measured.

## How we scored the whole system

The final assistant combines two searches. One matches keywords with BM25. The other uses BGE-M3 [13], a model that turns text into numbers so that similar meanings end up close together. The two rankings are merged with reciprocal rank fusion [14], which rewards chunks that rank well in both. In the tested setup, a local language model then reads the top two chunks and writes the answer.

A RAG system can fail in two places, so we scored both.

### Did the search find the right chunk?

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Metric | What it asks | Score |
|---|---|---|
| Hit@5 | Is at least one correct chunk in the top five? | 88% (141 of 160) |
| Hit@2 | Is one in the top two, the ones the model reads? | 78% |
| MRR | How high is the first correct chunk? 1.0 is always first | 0.74 |
| NDCG@5 | Are the correct chunks near the top of the list? 1.0 is a perfect order | 0.65 |
| Precision@5 | How much of the top five is correct? Many questions have only one or two correct chunks, so this stays low | 0.29 |

</div>

<figure class="my-8">
  <img src="/projects/candlelight/benchmark-light.png" alt="Hit at 5 by difficulty: easy 94% of 100 questions, medium 78% of 41, hard 79% of 19, all 88% of 160." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/benchmark-dark.png" alt="Hit at 5 by difficulty: easy 94% of 100 questions, medium 78% of 41, hard 79% of 19, all 88% of 160." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Hit@5 of the final system by question difficulty (160 questions).</figcaption>
</figure>

These numbers belong to the whole system, not to chunking alone. I also checked how much the hand-written chunks carried: for 9 of the 141 successful questions, they were the only correct chunk in the top five. Useful, but not what holds the system up.

### Is the answer any good?

For the written answers we used the **RAG triad** [15], three checks between the question, the context, and the answer, plus a fourth score called **faithfulness**: does the reply avoid claims the chunks do not support? Instead of a person grading every answer, a second, larger language model scored all 160 from 1 to 5. This is known as **LLM-as-a-judge** [16].

<figure class="my-8">
  <img src="/projects/candlelight/rag-triad-light.png" alt="Triangle between question, context, and answer with average scores out of 5: context relevance 4.63, answer relevance 3.98, groundedness 3.55. Faithfulness 3.61." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/rag-triad-dark.png" alt="Triangle between question, context, and answer with average scores out of 5: context relevance 4.63, answer relevance 3.98, groundedness 3.55. Faithfulness 3.61." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The RAG triad: three checks between question, context, and answer, with average scores from 1 to 5.</figcaption>
</figure>

The pattern is clear. The chunks are usually relevant (4.63 out of 5), but the model sometimes adds things that are not in them (3.55 for groundedness). Part of that is by design, because the app is allowed to improvise scenarios, and it labels them "homebrew". Part of it is simply room to improve.

### Alice finds her book, John does not

Meet two example DMs, with real results from the test run.

**Alice** asks, "Where is the puzzle book with the letter T?" The first two results are both 20 words long, and both are the right passage. The app answers that it is on the middle table in M11, the laboratory. Correct.

**John** asks, "Which monster in the mansion is vulnerable to fire?" The answer is one short line inside a monster box, but none of the top five results is that box. The app replies: "No information available." That is better than inventing a monster, but it did not help him.

Alice's question names the thing she wants. John's describes it. Which one is closer to how you search when you are in a hurry?

### When the players go off script

Players rarely follow the book. Candlelight is also meant to help when the table goes off script.

In this adventure, the way out of the mansion is hidden in seven books around the house. Each has one letter on its spine, and together they spell the word that opens the exit. Now imagine a player saying, "Let's just burn the library down."

A good answer looks up more than the rules. It reminds the DM that the exit is literally made of books, and suggests a few ways to play it. Our test set had this exact question, with a reference answer that offers three options:

- **The fire spreads fast.** The book monster hiding in the library takes extra damage from fire, but the flames catch the shelves too, and the party has a few rounds to save what matters.
- **The house reacts.** Cumin and Coriander, the two small kitchen servants, rush in with water, upset about their masters' books. In their panic they let slip a warning about the books with single letters, so the reckless act becomes a clue.
- **The mystery survives.** If the book with the letter R burns, a scorched but readable spine can still be found in the ashes.

The players still get the drama, and the adventure stays solvable. Ideas that come straight from the book are marked as such, and improvised ones are labeled "homebrew," so the DM always knows which is which.

That is the goal. The real answers were mixed:

- When the question was "My players try to set the swarm of animated books on fire inside the library," the first scenario came from the book: the swarm is weak to fire, and the flames spread to nearby books. The other two, a hidden chamber and a sudden portal, were made up. The app did label them homebrew, but the judge model rated them as unsupported.
- When the question was "My players want to burn down the library," the search went to the wrong room. The mansion has two libraries, and it picked the Chained Library (M13) instead of the Library (M3). Every scenario after that was about the wrong place.

The second case is a chunking lesson again. Two rooms with almost the same name need something more than their names to tell them apart.

Session notes can tell a DM what already happened at the table. Candlelight tries to cover what the book says should happen next. That is really what it is about: helping Dungeon Masters keep the game running smoothly, even when the players have other plans.

## The monster in the wrong room

Looking into John's missing answer turned up something else. The monster box he needed belongs to the swarm of books in the **Library**, M3. In my tree, it is filed under the **Exercise Room**, M4.

<figure class="my-8">
  <img src="/projects/candlelight/wrong-room-light.png" alt="Simplified page. Left column: M3 Library, then the heading M4 Exercise Room. Right column: an illustration, then the stat block of the Swarm of Animated Books. The block was filed under M4 but belongs to M3." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/wrong-room-dark.png" alt="Simplified page. Left column: M3 Library, then the heading M4 Exercise Room. Right column: an illustration, then the stat block of the Swarm of Animated Books. The block was filed under M4 but belongs to M3." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">How reading order on a two-column page placed a monster box under the wrong room.</figcaption>
</figure>

The chunker reads the left column first, then the right one. Near the bottom of the left column, a new heading starts room M4. The monster box sits in the right column, so by reading order it comes after that heading. The rule "everything after a heading belongs to that heading" did exactly what I told it to do.

A sidebar about two kitchen servants has the same problem: it is filed under the Pantry. The words are correct in both cases. The address is not.

I have not fixed this yet. The checks I had at the time (coverage, empty chunks, missing parents) all passed, because none of them asked, "Is this the right parent?"

## A small guide to choosing your own cut

If you are about to chunk a document of your own, please do not copy my settings. They fit one colorful adventure book. What does travel to other documents is the way of deciding.

### What worked for this book, and why

**Hierarchical and typed chunking** was the best fit here, for three reasons that belong to this book:

- The design carries meaning. A color tells you what a block is for.
- The content has clear places. Almost everything belongs to a room.
- The questions are small. A DM usually wants one box, not a whole chapter.

Take one of these away and the answer may change. If the same story were a plain novel, there would be no boxes to detect, and most of my rules would be useless.

### What may work for yours

<figure class="my-8">
  <img src="/projects/candlelight/choose-method-light.png" alt="Four questions and a fallback from top to bottom. Boxes, colors, or tables carry meaning: hierarchical and typed, which is where the D&amp;D book landed. One clear object per answer: entity-based. Clear headings: by heading. Long prose that drifts between topics: paragraphs, then try semantic. None of these: fixed-size with overlap." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/choose-method-dark.png" alt="Four questions and a fallback from top to bottom. Boxes, colors, or tables carry meaning: hierarchical and typed, which is where the D&amp;D book landed. One clear object per answer: entity-based. Clear headings: by heading. Long prose that drifts between topics: paragraphs, then try semantic. None of these: fixed-size with overlap." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">A simple decision flow for choosing a starting chunking method.</figcaption>
</figure>

The table adds what to watch out for. Only the first row comes from my own test. The others are starting points to check, not results.

<div class="my-6 overflow-x-auto text-sm [&_table]:w-full [&_table]:min-w-[34rem] [&_th]:border-b [&_th]:border-gray-200 [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_td]:border-b [&_td]:border-gray-100 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-800">

| Your document | A good first try | Watch out for |
|---|---|---|
| Game books, illustrated manuals | Hierarchical and typed | Reading order in columns, boxes under the wrong parent |
| Product lists, FAQs, glossaries | Entity-based | Details about one object scattered over many pages |
| Technical docs, policies, contracts | By heading, with long sections split | Clauses that depend on a definition somewhere else |
| Transcripts, interviews, essays | Paragraphs or speaker turns, then semantic | Extra cost without a clear gain [9] |
| Reports with many tables | One table, one chunk, with its title and column names | Tables cut in half, numbers without their labels |
| Mixed or messy text | Fixed-size with some overlap | Sentences and boxes cut in the middle |

</div>

### Six steps to decide

1. **Look at the pages first.** Open ten of them and ask what a human uses to find things: headings, colors, tables, numbering?
2. **Write 10 to 20 real questions.** Do this before you write any chunking code. Mark the passage that answers each one. The length of those passages is a good hint for the size of your chunks.
3. **Build the simplest version.** Cut by a fixed number of words or by heading. This is your baseline, the number that every smarter method has to beat.
4. **Add structure only where the baseline fails.** Read the questions it gets wrong. Is the answer cut in half, buried in a long chunk, or missing its context? Each problem needs a different fix.
5. **Give every chunk its address.** Add the title and the name of the parent. In my test, this alone moved the typed pieces from 62% to 70%.
6. **Compare fairly, then read some chunks yourself.** Keep the questions and the search the same, and change only the cut. Then open 20 random chunks and ask: does this make sense alone, and is it in the right place?

### Before you call it done

- **How much can your model read?** With little space, the cut matters a lot. With plenty of space, simple sections may be enough.
- **Is the text clean?** Fix scanning mistakes and remove page headers before cutting, not after.
- **Will there be more documents?** Hand-written rules are fine for one book. For a hundred different ones, choose something simpler that survives a new layout.
- **Is it worth the effort?** If a smarter cut does not beat the baseline on your own questions, keep the baseline.

If you remember only one thing: **there is no best chunking method, only a best fit between a document, its questions, and the space your model has to read.**

## Tech stack

- **Chunking**: Python, PyMuPDF, NumPy, regular expressions, `difflib` for fuzzy heading matching, optional summaries from Llama 3.2 3B through Ollama
- **Search**: BM25, BGE-M3 embeddings, ChromaDB, reciprocal rank fusion
- **Answers**: Qwen3 8B running locally through Ollama by default, with an optional mode that uses Llama 3.3 70B in the cloud through Groq
- **App**: SwiftUI for macOS, FastAPI
- **Evaluation**: 160 labeled questions, Qwen3 14B as the judge, pandas; spaCy word vectors for the semantic chunking test

## Limitations

- **One chapter, one layout.** The color rules and the outline were made for these nine pages. Another book needs new thresholds, and probably new signals.
- **Part of v8 is manual.** 36 of the 115 chunks are hand-written. That is fine for one adventure and does not scale to a bookshelf.
- **Some addresses are wrong.** At least two boxes sit under the wrong room because of the two-column layout.
- **The fair test has a home advantage.** The labels were written using chunks shaped like mine, which can favor typed pieces. It also used keyword search only.
- **The test is small.** The 6.5 point lead over full sections at 500 words has a 95% range of roughly 2 to 11 points.
- **The judge is a relative.** Qwen3 14B scored answers written by Qwen3 8B. Language models can favor answers like their own [16], so the answer scores may be a little generous.

## What I am taking with me

- **Look at the page before you parse it.** The most useful information about this text was never in the text. It was in the color behind it.
- **A small chunk needs its address.** Cutting well is half the job. Telling each piece where it came from is the other half.
- **Change one thing at a time.** I mixed up a search improvement with a chunking improvement, and wrote it down as fact.
- **Check for wrong, not only for missing.** All my checks passed while a monster was in the wrong room.

If I continue, I would first fix the parent of each box by using its position on the page, and then test the same chunker on a second chapter without touching the rules.

## Back to the table

The silence at the start of this post is only a few seconds long. But those seconds are when a story loses its spell, and a small light at the right moment can keep it going.

It is easy to think that the clever part of an assistant like this is the model that talks. After this project, I think a lot of it is decided earlier, by whoever chooses where one thought ends and the next begins. If someone had to cut your own notes into pieces, would each piece still make sense alone?

## References

1. Nowakowski, T. (2023, March 31). 14 fun facts about Dungeons & Dragons. *Smithsonian Magazine*. [smithsonianmag.com](https://www.smithsonianmag.com/history/14-fun-facts-about-dungeons-dragons-180981905/)
2. Silverman, R. (2023, March 31). What is Dungeons & Dragons? *D&D Beyond*. [dndbeyond.com/posts](https://www.dndbeyond.com/posts/1480-what-is-dungeons-dragons)
3. r/DMAcademy. (2021). New DM here. How do you deal with how overwhelming being a DM can be? *Reddit*. [reddit.com/r/DMAcademy](https://www.reddit.com/r/DMAcademy/comments/ovmq41/new_dm_here_how_do_you_deal_with_how_overwhelming/)
4. Paizo Forums. Running published adventures. *Dungeon Magazine: General Discussion*. [paizo.com/threads](https://paizo.com/threads/rzs2gk9v?Running-Published-Adventures)
5. Blacksteel. (2011, February 11). Some notes on running games II: Running a session. *Tower of Zenopus*. [towerofzenopus.blogspot.com](https://towerofzenopus.blogspot.com/2011/02/some-notes-on-running-games-ii-running.html)
6. Wizards of the Coast. (2021). *Candlekeep Mysteries*. *D&D Beyond*. [dndbeyond.com/sources/cm](https://www.dndbeyond.com/sources/cm)
7. Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H., Lewis, M., Yih, W., Rocktäschel, T., Riedel, S., & Kiela, D. (2020). Retrieval-augmented generation for knowledge-intensive NLP tasks. In *Advances in Neural Information Processing Systems (NeurIPS)*. [arXiv:2005.11401](https://arxiv.org/abs/2005.11401)
8. PyMuPDF. Appendix 1: Details on text extraction. *PyMuPDF documentation*. [pymupdf.readthedocs.io](https://pymupdf.readthedocs.io/en/latest/app1.html)
9. Qu, R., Tu, R., & Bao, F. S. (2025). Is semantic chunking worth the computational cost? In *Findings of the Association for Computational Linguistics: NAACL 2025* (pp. 2155-2177). [aclanthology.org](https://aclanthology.org/2025.findings-naacl.114)
10. Robertson, S., & Zaragoza, H. (2009). The probabilistic relevance framework: BM25 and beyond. *Foundations and Trends in Information Retrieval, 3*(4), 333-389. [nowpublishers.com](https://nowpublishers.com/article/Details/INR-019)
11. Smith, B., & Troynikov, A. (2024). *Evaluating chunking strategies for retrieval*. Chroma Technical Report. [trychroma.com/research](https://www.trychroma.com/research/evaluating-chunking)
12. Shaukat, M. A., Adnan, M., & Kuhn, C. C. N. (2026). *A systematic investigation of document chunking strategies and embedding sensitivity*. [arXiv:2603.06976](https://arxiv.org/abs/2603.06976)
13. Chen, J., Xiao, S., Zhang, P., Luo, K., Lian, D., & Liu, Z. (2024). *M3-Embedding: Multi-linguality, multi-functionality, multi-granularity text embeddings through self-knowledge distillation*. [arXiv:2402.03216](https://arxiv.org/abs/2402.03216)
14. Cormack, G. V., Clarke, C. L. A., & Büttcher, S. (2009). Reciprocal rank fusion outperforms Condorcet and individual rank learning methods. In *Proceedings of the 32nd International ACM SIGIR Conference* (pp. 758-759). [cormack.uwaterloo.ca](https://cormack.uwaterloo.ca/cormacksigir09-rrf.pdf)
15. TruLens. RAG triad. *TruLens documentation*. [trulens.org](https://www.trulens.org/getting_started/core_concepts/rag_triad/)
16. Zheng, L., Chiang, W.-L., Sheng, Y., Zhuang, S., Wu, Z., Zhuang, Y., Lin, Z., Li, Z., Li, D., Xing, E. P., Zhang, H., Gonzalez, J. E., & Stoica, I. (2023). Judging LLM-as-a-judge with MT-Bench and Chatbot Arena. In *Advances in Neural Information Processing Systems (NeurIPS), Datasets and Benchmarks Track*. [arXiv:2306.05685](https://arxiv.org/abs/2306.05685)
