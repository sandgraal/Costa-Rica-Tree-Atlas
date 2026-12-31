# Tree health review

Date: 2026-12-31. Page: `/[locale]/diagnose`. Data: [`reports/tree-health.json`](../reports/tree-health.json).

## What was wrong

The old tool looked up the full text of the button, never found it, and fell back to one entry. Every sign, in both
languages, answered "yellow leaves, apply chelated iron", even for a leaning tree.

## How the new answers work

- 30 signs, 37 possible causes, 40 sources. Every cause has a source. A sign with none says "we do not know".
- Each source keeps a `quote` that was found word for word on its page (or in its PDF) on 2026-12-31.
- `danger` means something may fall. `report` means the plant health service (SFE) should hear about it.

## Limits

- **No plant pathologist or arborist has read this.** The page says so. The text was written with AI help.
- General signs rest mostly on United States university guides, because few free Costa Rican ones were found.
- A quote supports the main point of its source, not every word of the advice. Some practical steps are plain caution: keep away, take a photo, ask a professional, disinfect tools.
- Status in Costa Rica is as old as its source: avocado root rot 1993, mango anthracnose 2013, HLB and lethal yellowing 2024, laurel wilt November 2026.
- Laurel wilt has no record in Costa Rica in EPPO. It was not found in the SFE 2024 list, so the page does not call it regulated.
- Left out for lack of a source: drooping branches, anthracnose of avocado and guanábana in Costa Rica, bacterial wilt of teak, and how to control leafcutter ants.

## Who should check first

A plant pathologist for the causes marked `report`, and an arborist for those marked `danger`.
