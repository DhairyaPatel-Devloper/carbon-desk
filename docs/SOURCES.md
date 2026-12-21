# Sources

Every number in Carbon Desk comes from one of these official publications, or is entered by
the user and labelled as theirs. Nothing is estimated by us.

## Data files (imported by `tools/`)

| What | Publisher and date | Legal basis | Used for |
| --- | --- | --- | --- |
| Default values, definitive period (corrected version) | European Commission, DG TAXUD, 10 Aug 2026 | Implementing Regulation (EU) 2026/1740 correcting (EU) 2025/2621, Annexes I and IV | The value the EU assumes per country and CN code; the production route marker |
| CBAM benchmarks, definitive period | European Commission, DG TAXUD, 13 Feb 2026 | Implementing Regulation (EU) 2025/2620, Annex, point 5 | Column A (process) and Column B (whole chain) benchmarks |

Links to the exact files are in `tools/sources.json`; their SHA-256 hashes are in the header of
each generated module under `app/src/data/`. The Commission states that the Excel files are
informative and that the regulations hold the legally binding values.

## Rules and guidance

| Document | Date | Used for |
| --- | --- | --- |
| Regulation (EU) 2023/956 (the CBAM Regulation) | 10 May 2023, as amended | Scope, Annex II (goods with direct emissions only), Articles 6, 9 and 31 |
| Implementing Regulation (EU) 2025/2547 (Methodology Act) | 10 Dec 2025 | How embedded emissions are calculated; standard fuel factors (Annex II, section G) |
| Implementing Regulation (EU) 2025/2620 (Free Allocation Adjustment Act) | 16 Dec 2025 | Free allocation formulas and benchmarks |
| Implementing Decision (EU) 2026/1862 | 23 Jul 2026 | Cross-sectoral correction factor: 100% for 2026-2030 |
| Guidance No. 2: Quick guide for non-EU operators | 14 Aug 2026 | Which data an operator must collect; treatment of precursors |
| Guidance No. 3: Methods for the calculation of embedded emissions | 14 Aug 2026 | Default values for precursors and the mark-up; Table 4-7 fuel factors |
| Guidance No. 4: Free allocation adjustment | 14 Aug 2026 | Equations (1), (2), (4), (6); Table 2-1 CBAM factor; Table 2-2 route markers; benchmark selection |
| Guidance No. 5d: Iron and steel | 14 Aug 2026 | Worked examples used as golden tests (example installation No. 3, Tables 4-6 and 4-11) |
| CBAM operator emissions report template V1.0 and user manual | 18 Dec 2026 | Field list for the buyer report |

All guidance documents and the template are published on the Commission's "CBAM legislation
and guidance" page (taxation-customs.ec.europa.eu).

## Certificate prices

The Commission publishes one price per quarter for goods imported in 2026:
EUR 75.36 (Q1, published 7 Apr 2026), EUR 75.28 (Q2, 6 Jul 2026), EUR 82.32 (Q3, 5 Oct 2026).
The Q4 price is due on 4 January 2027. The values are stored in
`app/src/engine/constants.mjs` and can be changed in the app settings.

## What is not from an official source

- Figures a user or supplier enters (fuel quantities, tonnes produced, supplier values,
  conversion from litres or cubic metres to kilograms). These are shown as the user's values.
- The sample exporter in the app. It is fictional and labelled as a sample; the calculation
  it runs through is the real one with the official values.
