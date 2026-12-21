---
title: "Where Should You Cut a Book? Teaching a Dungeon Master's Assistant to Read the Page"
description: How I turned nine pages of a printed D&D adventure into chunks a local AI assistant can search, by reading box colors and fonts instead of counting words.
tags:
  - NLP
  - RAG
  - Machine Learning
  - Human-Centered AI
date: 2026-06-14
featured: true
---

## Overview

Picture a game night. Five friends around a table, dice everywhere, and one person behind a cardboard screen running the whole world: the Dungeon Master, or DM. Someone asks, "Wait, what is in this room again?" Everyone looks at the DM. The DM looks at the book. The book has the answer, somewhere.

Have you ever searched a long document for one sentence while people waited for you? Then you know that silence.

**Candlelight** is a team project that tries to shorten it. It is an assistant for Dungeon Masters that answers questions about one published adventure, "The Joy of Extradimensional Spaces", the first chapter of *Candlekeep Mysteries* [1]. It runs on a laptop, so nothing about your session has to leave the table.

Under the hood it uses **retrieval-augmented generation (RAG)** [2]: first search the book for the relevant passages, then let a language model write an answer from what was found. The model is only as good as the passages it receives.

That is where my part comes in. My main contribution was the **chunking**: deciding how the book gets cut into the pieces, called chunks, that the search can return. It sounds like the boring step. It is where most of my time went.

Three rules guided it:

- **One chunk, one purpose.** A monster's numbers, a treasure, and a text to read aloud should not be glued together.
- **Every chunk knows where it lives.** Its room, its section, and its page travel with it.
- **The book's words stay the book's words.** Cutting must not rewrite the original.

<figure class="my-8">
  <img src="/projects/candlelight/pipeline-light.png" alt="Eight steps: PDF in with 9 pages, clean, read the design, build the tree, add context, 115 chunks out, search, answer. Steps 2 to 6 are highlighted as the chunking work." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/pipeline-dark.png" alt="Eight steps: PDF in with 9 pages, clean, read the design, build the tree, add context, 115 chunks out, search, answer. Steps 2 to 6 are highlighted as the chunking work." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The whole system in one picture. Steps 1 to 6 happen once per book; steps 7 and 8 happen for every question.</figcaption>
</figure>

The rest of this post follows the chunks: what the page looks like, how each version cut it, what a fair test said, and what I had to take back along the way.

## Meet the data: nine pages that are not just text

The source is a nine-page PDF of one chapter. It describes a magical mansion with 19 numbered rooms, M1 to M19, plus the story before and after it. In total it holds about 5,700 words.

Nine pages sounds small. But an adventure is not written like a novel. A single page can hold a room description, a box to read aloud, a monster's statistics, a hidden treasure, and a sidebar with advice, spread over two columns. Your eyes separate them in a second. A program that extracts plain text sees one long stream.

The text layer was also messy, with small scanning mistakes. Room M13 sometimes appeared as `Ml3`, with the letter l. The dice roll `6d10` became `6dl0`. For a human that is a shrug. For a keyword search, `Ml3` and `M13` are simply different words.

One note on rights: the book belongs to its publisher, so this post does not include its pages or its passages. The page drawings below are my own simplified versions.

## What the page told me

### The design already says what each block is

Where should the cuts go? It turns out the book's designers had already answered that, with color and type.

<figure class="my-8">
  <img src="/projects/candlelight/page-signals-light.png" alt="Four visual signals and how many blocks each one found: pink-mauve box is read-aloud text, 17. Cream box with Armor Class is a monster stat block, 3. Cream box without it is a sidebar, 2. Bold italic opening is a named topic, 20." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/page-signals-dark.png" alt="Four visual signals and how many blocks each one found: pink-mauve box is read-aloud text, 17. Cream box with Armor Class is a monster stat block, 3. Cream box without it is a sidebar, 2. Bold italic opening is a named topic, 20." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">The gray lines stand in for the book's text. The colors are close to the real ones.</figcaption>
</figure>

A pink-mauve box is always something the DM reads to the players. A cream box is either a monster or a sidebar, and the words "Armor Class" (how hard a creature is to hit) tell them apart. A paragraph opening in bold italic introduces something with a name, such as a treasure or a secret door.

So I stopped treating the PDF as text and started treating it as a **page**. With PyMuPDF [3], every line comes with its font, size, and position. I also rendered each page as an image and sampled the color behind each line. The rule itself is small:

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

There is no machine learning in this step. It is fast, it gives the same result every time, and when it is wrong I can see why.

### Rooms are the wrong size for an answer

My earlier version, v3, made one chunk per heading. It was tidy: 30 chunks, one for each section or room. But the average chunk had 189 words, and the largest had 538, because one room carried two full monster descriptions.

A DM rarely asks for a whole room. They ask for one thing in it.

<figure class="my-8">
  <img src="/projects/candlelight/answer-size-light.png" alt="Words in the chunk that holds the answer, section versus typed piece. Dining room treasure: 182 versus 16. Puzzle book with the letter T: 213 versus 20. Bedroom read-aloud: 197 versus 59. Animated broom stats: 538 versus 164." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/answer-size-dark.png" alt="Words in the chunk that holds the answer, section versus typed piece. Dining room treasure: 182 versus 16. Puzzle book with the letter T: 213 versus 20. Bedroom read-aloud: 197 versus 59. Animated broom stats: 538 versus 164." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Shorter is only better here because the small chunk still holds the complete answer.</figcaption>
</figure>

This matters for the model too. In the final system, the language model reads only the **top two chunks**. If each one is mostly unrelated text, there is little space left for what the question needs.

## From a page to a tree of chunks

The chunker works in four steps, and each one solves a specific problem:

- **Clean first.** Page numbers, running titles, and decorative scraps are removed: 13 of the 787 extracted lines. Common scanning mistakes are repaired, so `Ml3` becomes `M13` again.
- **Build the skeleton.** Headings are matched against an outline of the chapter, giving 30 sections and rooms. The matching is fuzzy, meaning a heading with a typo still finds its place.
- **Cut the typed pieces.** Inside each room, the signals above separate read-aloud text, monsters, sidebars, and named topics. Topics are then sorted further into puzzles, treasures, clues, and so on.
- **Give every piece an address.** Each chunk stores its parent, its full path, its page, a short summary, keywords, and links to related chunks.

The result is a **tree**: adventure, section, room, piece. A treasure in the dining room is a small chunk by itself, but it still knows it belongs to the dining room.

### Five versions, and one step backwards

<figure class="my-8">
  <img src="/projects/candlelight/versions-light.png" alt="Chunks per version: v3 30, v4 71, v6 66, v7 70, v8 115. Version 8 is made of 71 chunks from the page, 8 assembled by code, and 36 written by hand." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/versions-dark.png" alt="Chunks per version: v3 30, v4 71, v6 66, v7 70, v8 115. Version 8 is made of 71 chunks from the page, 8 assembled by code, and 36 written by hand." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">More chunks was never the goal. What counts as one piece changed each time.</figcaption>
</figure>

**v4** was the big change: typed pieces inside rooms, 71 chunks instead of 30. The average chunk dropped to 80 words. (v5 kept those chunks and worked on search and answers.)

**v6** was the merge. While I was cutting the page, a teammate had been building something different from the same book: structured records for each game entity, such as a character, an item, or a puzzle. Two good ideas, two different definitions of "one piece". We settled on a simple contract: **one entity, one record**. The meaning came from their fields, the position and hierarchy came from mine, and no text was stored twice.

It also introduced a quiet bug. Two monsters printed one after the other, a swarm of books and a broom, were fused into a single 374-word chunk. Nothing crashed. The only trace was a stat block count that dropped from three to two. The fix in v8 looks for a second "Armor Class" inside one box and splits at the next creature name.

**v8** is the version the assistant uses. It has 115 chunks, and I want to be exact about where they come from:

- **71** are cut directly from the page.
- **8** are assembled by code: seven character profiles, which collect the sentences about a person from across the chapter, and one root record.
- **36** are written by hand: key puzzles, items, clues, and encounters whose details are scattered over several rooms.

Those 36 are not automatic, and they would not appear by themselves for a new book. More on that in the limitations.

## The number I had to take back

In my first write-up of this project, I said that better chunking raised the search score from 0.29 to 0.89. I called it the biggest jump of the whole project. That was not right.

The score was MRR (mean reciprocal rank), which rewards putting the right result near the top: 1.0 means always first. Both numbers were real. But when I went back to my own notes, both had been measured on the **same v4 chunks**, with 14 questions. What changed between them was the search method: plain word counting against BM25 [4], a classic keyword ranking that stops long texts from winning just because they are long.

So it was a result about search. It said nothing about chunking. Have you ever repeated a number so often that you stopped asking where it came from? I had.

That left a real question open: did my chunking help at all?

## Choosing a cut: the fair test

For this post I ran the comparison I should have run at the start. Same book, same questions, same keyword search with the same settings. Only the cut changes.

The questions come from the project's test set of 160, each labeled with the chunks that answer it. I kept the 156 that point to at least one passage taken directly from the page. Then, following the idea of scoring retrieved text piece by piece instead of counting whole documents [5], I measured one thing: **of the words that answer the question, how many were found within the first 500 words retrieved?**

I included the simplest baseline too: ignore the page completely and cut every 80 or 200 words.

<figure class="my-8">
  <img src="/projects/candlelight/chunking-comparison-light.png" alt="Evidence found in the first 500 words: every 80 words 54%, every 200 words 60%, sections text only 58%, sections with title 63%, typed pieces text only 62%, typed pieces with names 70%." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/chunking-comparison-dark.png" alt="Evidence found in the first 500 words: every 80 words 54%, every 200 words 60%, sections text only 58%, sections with title 63%, typed pieces text only 62%, typed pieces with names 70%." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Adding names helped both structured versions: 5 points for sections, 8 points for typed pieces.</figcaption>
</figure>

Three things stood out:

- **Small is not the secret.** Cutting every 80 words gives pieces with the same average size as mine, and it did worst, at 54%. It cuts through the middle of things.
- **Structure alone is not enough either.** Typed pieces with only their own text reached 62%, just ahead of plain 200-word cuts at 60%.
- **Structure plus a name is what worked.** When each piece is indexed together with its title and the name of its parent, it reached 70%.

The last point makes sense if you imagine a tiny chunk that says a drawer contains silverware. Which drawer? Which room? A small piece loses its surroundings, so you have to hand them back.

My small test is in line with a much larger study of 36 chunking methods, which also found that cutting by content beats cutting by length [6].

### When does it matter most?

<figure class="my-8">
  <img src="/projects/candlelight/reading-budget-light.png" alt="Evidence found at 150, 250, 500, and 1,000 words. Typed pieces with names: 52%, 59%, 70%, 82%. Sections with title: 34%, 50%, 63%, 81%. Every 200 words: 27%, 40%, 60%, 72%." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/reading-budget-dark.png" alt="Evidence found at 150, 250, 500, and 1,000 words. Typed pieces with names: 52%, 59%, 70%, 82%. Sections with title: 34%, 50%, 63%, 81%. Every 200 words: 27%, 40%, 60%, 72%." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">In the real test run, the two chunks handed to the model held 223 words on average. That is the left side of this chart.</figcaption>
</figure>

If the model may read only 150 words, typed pieces find 52% of the evidence and full sections find 34%. With 1,000 words, the two are practically tied.

The same story shows up when you take the top five results. Full sections found 83% of the evidence and typed pieces 81%, a gap small enough to be chance. But the sections needed 1,186 words to do it, and the typed pieces needed 647. **About the same evidence, with 45% less to read.**

That is a smaller claim than "0.29 to 0.89". I like it much more, because I can defend it.

One more honest result: the extra summaries, keywords, and paths I added to the page-cut chunks in v8 made no measurable difference in this test (70% for both). They help filtering and page references, but they did not make keyword search better.

## How good is the whole system, really?

The final assistant combines two searches. One matches keywords. The other uses BGE-M3 [7], a model that turns text into numbers so that similar meanings end up close together. The two rankings are merged with reciprocal rank fusion [8], which rewards chunks that rank well in both. A local language model then writes the answer.

On all 160 test questions:

- **Hit@5 is 88%**: for 141 questions, at least one correct chunk was in the top five.
- **Hit@2 is 78%**: this is the stricter number, because two chunks are all the language model reads.
- **MRR is 0.74** within the top five: the first correct chunk is usually first or second.

<figure class="my-8">
  <img src="/projects/candlelight/benchmark-light.png" alt="Hit at 5 by difficulty: easy 94% of 100 questions, medium 78% of 41, hard 79% of 19, all 88% of 160." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/benchmark-dark.png" alt="Hit at 5 by difficulty: easy 94% of 100 questions, medium 78% of 41, hard 79% of 19, all 88% of 160." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">Easy questions ask for one fact. Hard ones need several rooms at once, or some improvisation.</figcaption>
</figure>

These numbers belong to the whole system, not to chunking alone. I also checked how much the hand-written chunks carried: 9 of the 141 hits had no other correct chunk in the top five. Useful, but not what holds the system up.

### Alice finds her book, John does not

Meet two example DMs, with real results from the test run.

**Alice** asks, "Where is the puzzle book with the letter T?" The first two results are both 20 words long, and both are the right passage: one hand-written, one cut from the page. That is everything the model needs, in 40 words.

**John** asks, "Which monster in the mansion is vulnerable to fire?" The answer is one short line inside a stat block. None of the top five results is that stat block. He gets general descriptions of rooms and of the mansion.

Alice's question names the thing she wants. John's describes it. Which one is closer to how you search when you are in a hurry?

## The monster in the wrong room

Looking into John's missing answer turned up something else. The stat block he needed belongs to the swarm of books in the **Library**, M3. In my tree, it is filed under the **Exercise Room**, M4.

<figure class="my-8">
  <img src="/projects/candlelight/wrong-room-light.png" alt="Simplified page. Left column: M3 Library, then the heading M4 Exercise Room. Right column: an illustration, then the stat block of the Swarm of Animated Books. The block was filed under M4 but belongs to M3." loading="lazy" class="w-full rounded-xl border border-gray-100 dark:hidden" />
  <img src="/projects/candlelight/wrong-room-dark.png" alt="Simplified page. Left column: M3 Library, then the heading M4 Exercise Room. Right column: an illustration, then the stat block of the Swarm of Animated Books. The block was filed under M4 but belongs to M3." loading="lazy" class="hidden w-full rounded-xl border border-gray-800 dark:block" />
  <figcaption class="mt-2 text-center text-sm text-gray-500 dark:text-gray-400">To a human reader the box obviously goes with the Library. To a top-to-bottom reader it does not.</figcaption>
</figure>

The chunker reads the left column first, then the right one. Near the bottom of the left column, a new heading starts room M4. The monster box sits in the right column, so by reading order it comes after that heading. The rule "everything after a heading belongs to that heading" did exactly what I told it to do.

A sidebar about two kitchen servants has the same problem: it is filed under the Pantry. The words are correct in both cases. The address is not. And I had just learned how much the address matters.

I have not fixed this yet. It is in the final version, and the checks I had at the time (coverage, empty chunks, missing parents) all passed, because none of them asked, "Is this the right parent?"

## Tech stack

- **Chunking**: Python, PyMuPDF, NumPy, regular expressions, `difflib` for fuzzy heading matching, optional summaries from Llama 3.2 3B through Ollama
- **Search**: BM25, BGE-M3 embeddings, ChromaDB, reciprocal rank fusion
- **Answers**: Qwen3 8B running locally through Ollama
- **Evaluation**: 160 labeled questions, pandas, and openpyxl

## Limitations

- **One chapter, one layout.** The color rules and the outline were made for these nine pages. Another book needs new thresholds, and probably new signals.
- **Part of v8 is manual.** 36 of the 115 chunks are hand-written. That is fine for one adventure and does not scale to a bookshelf.
- **Some addresses are wrong.** At least two boxes sit under the wrong room because of the two-column layout.
- **The fair test has a home advantage.** The labels were written using chunks shaped like mine, which can favor typed pieces. It also used keyword search only, so I cannot say how large the gap is with embeddings.
- **The test is small.** 156 questions about one chapter. The 6.5 point lead over sections at 500 words has a 95% range of roughly 2 to 11 points.

## What I am taking with me

- **Look at the page before you parse it.** The most useful information about this text was never in the text. It was in the color behind it.
- **A small chunk needs its address.** Cutting well is half the job. Telling each piece where it came from is the other half.
- **Change one thing at a time.** I mixed up a search improvement with a chunking improvement, and wrote it down as fact.
- **Check for wrong, not only for missing.** All my checks passed while a monster was in the wrong room.

If I continue, I would first fix the parent of each box by using its position on the page, and then test the same chunker on a second chapter without touching the rules.

## Back to the table

The silence at the start of this post is only a few seconds long. But those seconds are when a story loses its spell.

It is easy to think that the clever part of an assistant like this is the model that talks. After this project, I think a lot of it is decided earlier, by whoever chooses where one thought ends and the next begins. If someone had to cut your own notes into pieces, would each piece still make sense alone?

## References

1. Wizards of the Coast. (2021). *Candlekeep Mysteries*. *D&D Beyond*. [dndbeyond.com/sources/cm](https://www.dndbeyond.com/sources/cm)
2. Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H., Lewis, M., Yih, W., Rocktäschel, T., Riedel, S., & Kiela, D. (2020). Retrieval-augmented generation for knowledge-intensive NLP tasks. In *Advances in Neural Information Processing Systems (NeurIPS)*. [arXiv:2005.11401](https://arxiv.org/abs/2005.11401)
3. PyMuPDF. Appendix 1: Details on text extraction. *PyMuPDF documentation*. [pymupdf.readthedocs.io](https://pymupdf.readthedocs.io/en/latest/app1.html)
4. Robertson, S., & Zaragoza, H. (2009). The probabilistic relevance framework: BM25 and beyond. *Foundations and Trends in Information Retrieval, 3*(4), 333-389. [nowpublishers.com](https://nowpublishers.com/article/Details/INR-019)
5. Smith, B., & Troynikov, A. (2024). *Evaluating chunking strategies for retrieval*. Chroma Technical Report. [trychroma.com/research](https://www.trychroma.com/research/evaluating-chunking)
6. Shaukat, M. A., Adnan, M., & Kuhn, C. C. N. (2026). *A systematic investigation of document chunking strategies and embedding sensitivity*. [arXiv:2603.06976](https://arxiv.org/abs/2603.06976)
7. Chen, J., Xiao, S., Zhang, P., Luo, K., Lian, D., & Liu, Z. (2024). *M3-Embedding: Multi-linguality, multi-functionality, multi-granularity text embeddings through self-knowledge distillation*. [arXiv:2402.03216](https://arxiv.org/abs/2402.03216)
8. Cormack, G. V., Clarke, C. L. A., & Büttcher, S. (2009). Reciprocal rank fusion outperforms Condorcet and individual rank learning methods. In *Proceedings of the 32nd International ACM SIGIR Conference* (pp. 758-759). [cormack.uwaterloo.ca](https://cormack.uwaterloo.ca/cormacksigir09-rrf.pdf)
