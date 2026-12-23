# Petrel BW-250 - fourth eval fixture, SDD only

`PET-SDD-0001_Petrel_BW-250_Architecture_and_SDD.pdf`, built 17 Dec 2026 for the JetZero call, kept in
`~/Downloads` beside the Aeolus, Halcyon and Vayu SDDs.

    87 pages - about 180,000 characters - 38 systems (each with an equipment list) - 40 unit-level figures - 44 zones - 8 routings

Reproducible: `rl_config.invariant` pins the timestamp and document id, so regenerate-and-compare-the-md5 is a
real check.

## What it is

A fictional 250 seat blended wing body airliner, 5,000 nm, 14 CFR Part 25 with special conditions. Two turbofans on
pylons above the aft centrebody, fly by wire with no mechanical reversion, elevons for pitch and roll, no horizontal
tail, slats only, centre of gravity held by fuel transfer to an aft trim tank. Same aircraft as the Petrel demo
project at system level; the text, parts and zones are written fresh (Waqas's call, 16 Dec 2026), so what Create
with AI builds from it is not a copy of the demo tables. Names no company.

## The discipline (audit.py, run on the built PDF)

    severity words outside the 1.3 scale naming   0
    probability targets, DAL, shall, FC or REQ ids 0
    time commitments, tolerance claims            0
    company or programme names                    0
    em or en dashes                               0
    _decompSectionChecklist replica: 38 coded groups, each seen in sections 5 and 6

Caught by the parser check: "Air Data and Inertial Reference System" was dropped by the non-functional title filter
(the word "reference"). Renamed "Air Data and Inertial System (ADR)".

Still owed: the real `_decompSectionChecklist` and a live Create with AI run have not been run on this document.

## Regenerate

    python3 build_sdd.py && python3 audit.py

content_front.py (1-4), content_sys_a/b/c.py (5, 38 systems), content_back.py (6 captions, Appendices A and B),
fig_core.py (general arrangement, two zonal figures), fig_sys.py (38 schematics), build_sdd.py (layout only).
