# Method: how Carbon Desk calculates

Every formula below comes from the European Commission's rules and guidance. The engine is in
`app/src/engine/` and is tested against the Commission's own worked examples
(`app/test/engine/golden.test.mjs`).

Abbreviations:

- **SEE**: specific embedded emissions, in tonnes CO2e per tonne of good.
- **SEFA**: specific embedded free allocation, in tonnes CO2e per tonne of good. It mirrors
  the free allowances an EU producer of the same good still receives.
- **m_i**: tonnes of input *i* used per tonne of product.

## 1. Certificates and cost

```
certificates per tonne = max(0, SEE - SEFA)
cost per tonne         = certificates per tonne x certificate price
```

Source: Regulation (EU) 2023/956, Articles 6 and 31; Guidance No. 4, section 2.1.
A carbon price paid in the country of origin can be deducted under Article 9; Carbon Desk
does not apply that deduction.

## 2. Default route (no verified data from the producer)

```
SEE  = default value x (1 + mark-up)
SEFA = CBAM factor x CSCF x benchmark (Column B)
```

- Default value: Annex I to Implementing Regulation (EU) 2025/2621 as corrected by (EU)
  2026/1740, by country and CN code. A country with no row of its own for a code uses the
  "other countries and territories" table, for a good and for an input alike. Annex IV (the
  highest value) is used only for an input whose country of production is not known, as in
  Guidance No. 3 and in the Commission's operator template (sheet `J_Precursors`).
- Mark-up: 10% (2026), 20% (2027), 30% (2028 onwards); 1% for fertilisers.
- Benchmark Column B: Implementing Regulation (EU) 2025/2620, Annex, point 5. The production
  route is taken from the last column of the default value table (Guidance No. 4,
  section 2.2.1.3). Year variants: (1) for 2026-27, (2) for 2028-30.
- Source for the formula: Guidance No. 4, Equation (6).

## 3. Actual route (goods made from bought steel or aluminium)

```
SEE  = own direct emissions / tonnes produced  +  sum over inputs (m_i x SEE_i)
SEFA = CBAM factor x CSCF x benchmark (Column A)  +  sum over inputs (m_i x SEFA_i)
```

- Own direct emissions from fuels: `quantity x net calorific value x emission factor`, with
  the standard factors of the Methodology Act, Annex II, section G (Guidance No. 3, Table 4-7).
- An input uses its producer's **verified** SEE. The app does not collect the producer's SEFA
  yet, so it calculates one from the Column B benchmark of the production route the supplier
  names, and says so next to the figure. A figure that is very low for the route named is
  flagged for the reviewer, because a wrong route would overstate the free allocation.
- Without a verification report an input uses the default value with mark-up and the Column B
  benchmark (Guidance No. 3, "When operators must use default values for precursor goods";
  Guidance No. 4, section 2.2.1.1). The default is looked up for the country the exporter
  registered for that supplier, never for a country typed into the form.
- A supplier's figure may cover any year from 2026 up to the year of the request (Guidance
  No. 4, Equation (4): not earlier than 2026).
- Scrap is not a CBAM good and counts as zero. Inputs made in the EU or an exempt country
  count as zero (Guidance No. 2, step 3).
- Only direct emissions count for iron, steel and aluminium goods (goods listed in Annex II
  to Regulation (EU) 2023/956). That is why the actual route is limited to those sectors.
- Sources for the formulas: Methodology Act (EU) 2025/2547, Annex II, point E; Guidance No. 4,
  Equations (2) and (4).

## 4. Factors by year

| Year | CBAM factor | CSCF | Mark-up on defaults |
| --- | --- | --- | --- |
| 2026 | 97.5% | 100% | 10% |
| 2027 | 95.0% | 100% | 20% |
| 2028 | 90.0% | 100% | 30% |
| 2029 | 77.5% | 100% | 30% |
| 2030 | 51.5% | 100% | 30% |
| 2031 | 39.0% | 100% (preliminary) | 30% |
| 2032 | 26.5% | 100% (preliminary) | 30% |
| 2033 | 14.0% | 100% (preliminary) | 30% |
| 2034 | 0% | 100% (preliminary) | 30% |

- CBAM factor: Guidance No. 4, Table 2-1.
- CSCF: Implementing Decision (EU) 2026/1862 fixes 100% for 2026-2030. Later years are not
  published; the guidance lists 1.0 as preliminary and so do we.

## 5. Certificate price

Published by the Commission each quarter for 2026 imports: EUR 75.36 (Q1), EUR 75.28 (Q2),
EUR 82.32 (Q3). The Q4 price is due on 4 January 2027. The app uses the latest published
price unless the user enters another one, and says which it used. For future years the price
is held constant and shown as an assumption.

## 6. Three scenarios

| Scenario | What goes into it | What the screens call it |
| --- | --- | --- |
| No data | Nothing. The default route. | "With no data (EU default)" |
| With your data | The factory's own fuel and production figures; supplier figures that are verified and accepted; the EU default for every other input. | "With your data (estimate)" while the factory's own figures are not verified; "Declarable today (verified)" once they are |
| If supplier figures are verified | As above, plus the suppliers' unverified figures as if they had been verified. | "If supplier figures are verified" |

**When a number counts.** Actual values can be used instead of default values only after an
accredited verifier has checked them (Guidance No. 2). So the second scenario is what the
buyer can declare only when the factory's own data is verified. The rules allow default values
for bought metal next to the factory's own verified data (Guidance No. 3, precursors), so
suppliers still on the default do not stop it from counting. Until then the difference to the
EU default is shown as "below the EU default", never as "saved".

The factory's "verified" status is a recorded statement: who said it, which verifier, which
report. Carbon Desk does not check verification reports.

The third scenario is never presented as something that can be declared.

## 7. Worked example (also a test)

Threaded bolts, CN 7318 15 88, made in India, 2026, certificate price EUR 82.32.

**No data**

```
SEE  = 5.72 x 1.10            = 6.292
SEFA = 0.975 x 1 x 1.364      = 1.3299     (Column B, route C: blast furnace steel)
certificates per tonne        = 4.9621
cost per tonne                = EUR 408.48
```

**With data**: own emissions 0.12 t CO2 per tonne; 1.05 t of wire rod per tonne of bolts;
the wire rod supplier reports 0.25 t CO2 per tonne from a scrap-based electric furnace.

```
SEE  = 0.12 + 1.05 x 0.25                       = 0.3825
SEFA = 0.975 x 0.038 + 1.05 x (0.975 x 0.066)   = 0.1046
certificates per tonne                          = 0.2779
cost per tonne                                  = EUR 22.88
```

The own-emission and supplier figures in this example are illustrative inputs. The default
value, benchmarks, factors and price are the official ones.

## 8. Limits

- Results are estimates until an accredited verifier has checked the underlying data.
- The Commission's Excel files are informative; the legally binding values are in the
  regulations they are taken from.
- Indirect (electricity) emissions, the Article 9 carbon price deduction, biomass fuels and
  process emissions from materials (for example limestone) are not calculated in this version.
