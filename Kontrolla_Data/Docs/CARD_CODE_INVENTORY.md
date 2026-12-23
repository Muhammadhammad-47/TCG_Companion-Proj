# Chu Yi TCG — Pre-Production Card Code & Sticker Sign-Off Sheet

Generated directly from src/game/data/cardRegistry.js (matched 1:1 with supabase/schema_card_verification.sql).

## Summary Totals
- **Basic Action (A-001–A-027):** 27 card types, 100 copies
- **Premium Action (A-028–A-048):** 21 card types, 50 copies
- **Future Action:** A-049 onward (do NOT renumber older cards)
- **Fate Cards (F-001–F-030):** 30 card types, 49 copies (CSV bottom sheet lists 50 / 49)

## Basic Action Cards (A-001–A-027)
| Code | Manual | Name | Type | Element | ET | Qty | Char Card Prompt |
|---|---|---|---|---|---:|---:|---|
| A-001 | A001 | ABANDON | OTHER | — | 0 | 3 | No |
| A-002 | A002 | ANTIDOTE X1 | HEAL | — | 0 | 5 | No |
| A-003 | A003 | ANTIDOTE X2 | HEAL | — | 0 | 2 | No |
| A-004 | A004 | ANTIDOTE FULL | HEAL | — | 0 | 2 | No |
| A-005 | A005 | ATTACK X1 | ATTACK | — | 1 | 10 | YES (center of table) |
| A-006 | A006 | ATTACK X2 | ATTACK | — | 2 | 2 | YES (center of table) |
| A-007 | A007 | BACK STAB | OTHER | — | 1 | 4 | No |
| A-008 | A008 | BOOMERANG | DEFENSE | — | 0 | 1 | No |
| A-009 | A009 | DEFENCE BASIC | DEFENSE | — | 0 | 10 | No |
| A-010 | A010 | DEFENCE COUNTER | DEFENSE | — | 0 | 3 | No |
| A-011 | A011 | DODGE BASIC | DEFENSE | — | 0 | 3 | No |
| A-012 | A012 | FIRE FLAME X1 | ATTACK | FIRE | 1 | 6 | No |
| A-013 | A013 | HEAL H10 | HEAL | — | 0 | 5 | No |
| A-014 | A014 | HEAL H20 | HEAL | — | 0 | 2 | No |
| A-015 | A015 | HEAL CLEAN + RESTORE | HEAL | — | 0 | 1 | No |
| A-016 | A016 | LIGHTNING X1 | ATTACK | LIGHTNING | 1 | 5 | No |
| A-017 | A017 | POISON X1 | ATTACK | POISON | 0 | 6 | No |
| A-018 | A018 | POISON X2 | ATTACK | POISON | 0 | 2 | No |
| A-019 | A019 | RETREAT BASIC | OTHER | — | 0 | 4 | No |
| A-020 | A020 | REVIVE | OTHER | — | 0 | 1 | No |
| A-021 | A021 | SLEEPY X1 | OTHER | — | 0 | 3 | No |
| A-022 | A022 | SHIELD BASIC +25HP | DEFENSE | — | 0 | 5 | No |
| A-023 | A023 | SOUL ALLIANCE | OTHER | — | 0 | 5 | No |
| A-024 | A024 | TIME MACHINE | OTHER | — | 0 | 2 | No |
| A-025 | A025 | VITALITY GAIN V10 | HEAL | — | 0 | 4 | No |
| A-026 | A026 | VISION X1 | OTHER | — | 0 | 3 | No |
| A-027 | A027 | X-CHANGE X1 | OTHER | — | 0 | 1 | No |

## Premium Action Cards (A-028–A-048)
| Code | Manual | Name | Type | Element | ET | Qty | Char Card Prompt |
|---|---|---|---|---|---:|---:|---|
| A-028 | A028 | DEFENCE D5 | DEFENSE | — | 0 | 5 | No |
| A-029 | A029 | DEFENCE D10 | DEFENSE | — | 0 | 4 | No |
| A-030 | A030 | DEFENCE D15 | DEFENSE | — | 0 | 3 | No |
| A-031 | A031 | DEFENCE D20 | DEFENSE | — | 0 | 2 | No |
| A-032 | A032 | DEFENCE FULL GUARD | DEFENSE | — | 0 | 2 | No |
| A-033 | A033 | FIRE FLAME X2 | ATTACK | FIRE | 1 | 2 | No |
| A-034 | A034 | FREEZE X2 | OTHER | — | 0 | 4 | No |
| A-035 | A035 | HEAL H30 | HEAL | — | 0 | 2 | No |
| A-036 | A036 | HEAL H40 | HEAL | — | 0 | 2 | No |
| A-037 | A037 | LIGHTNING X2 | ATTACK | LIGHTNING | 2 | 2 | No |
| A-038 | A038 | MISDIRECT BASIC | DEFENSE | — | 1 | 2 | No |
| A-039 | A039 | SHIELD ADVANCE +100HP | DEFENSE | — | 0 | 1 | No |
| A-040 | A040 | SHIELD FIRE+50HP | DEFENSE | — | 0 | 3 | No |
| A-041 | A041 | SHIELD SACRED PROTECTION | DEFENSE | — | 0 | 1 | No |
| A-042 | A042 | SLEEPY X2 | OTHER | — | 0 | 4 | No |
| A-043 | A043 | VAMPIRE LIFE STEAL | ATTACK | — | 1 | 1 | No |
| A-044 | A044 | VISION FULL | OTHER | — | 0 | 1 | No |
| A-045 | A045 | VITALITY GAIN V20 | HEAL | — | 0 | 2 | No |
| A-046 | A046 | VITALITY GAIN V30 | HEAL | — | 0 | 3 | No |
| A-047 | A047 | VITALITY GAIN V40 | HEAL | — | 0 | 2 | No |
| A-048 | A048 | X-CHANGE FULL | OTHER | — | 0 | 2 | No |

## Fate Cards (F-001–F-030)
| Code | Manual | Title | Rarity | Qty | Linked ateCards.js # | Notes |
|---|---|---|---|---:|---:|---|
| F-001 | F001 | No Weakness | COMMON | 4 | #8 | OK |
| F-002 | F002 | Level Up | COMMON | 6 | #18 | OK |
| F-003 | F003 | Power Steal | UNCOMMON | 3 | #29 | OK |
| F-004 | F004 | Zombie | RARE | 2 | #24 | OK |
| F-005 | F005 | Choose Your Fate: | COMMON | 5 | — | Missing artwork/effect entry in ateCards.js |
| F-006 | F006 | Poisoned | SECRET RARE | 1 | #5 | OK |
| F-007 | F007 | Robbed | SECRET RARE | 1 | #7 | OK |
| F-008 | F008 | Instant Death | RARE | 2 | #25 | OK |
| F-009 | F009 | Speed Up | UNCOMMON | 3 | #9 | OK |
| F-010 | F010 | 50/50 | RARE | 2 | #19 | OK |
| F-011 | F011 | CAN'T HEAL | SECRET RARE | 1 | #30 | OK |
| F-012 | F012 | No Kontrol | SECRET RARE | 1 | #21 | OK |
| F-013 | F013 | CAN'T REPLENISH | SECRET RARE | 1 | #27 | OK |
| F-014 | F014 | CAN'T LEVEL UP | SECRET RARE | 1 | #22 | OK |
| F-015 | F015 | STEAL YOUR FATE: | SECRET RARE | 1 | #17 | OK |
| F-016 | F016 | DECK WIPEOUT | SECRET RARE | 1 | #28 | OK |
| F-017 | F017 | FATE SWAP | SECRET RARE | 1 | #10 | OK |
| F-018 | F018 | PHONE | SECRET RARE | 1 | #23 | OK |
| F-019 | F019 | SUCKER | SECRET RARE | 1 | #26 | OK |
| F-020 | F020 | IMMORTAL | SECRET RARE | 1 | #31 | OK |
| F-021 | F021 | NO BLITZ | SECRET RARE | 1 | #20 | OK |
| F-022 | F022 | DECK WIPE | SECRET RARE | 1 | #2 | OK |
| F-023 | F023 | JACKPOT | SECRET RARE | 1 | #16 | OK |
| F-024 | F024 | LUCKY STRIKE | SECRET RARE | 1 | #12 | OK |
| F-025 | F025 | DISASTER | SECRET RARE | 1 | #15 | OK |
| F-026 | F026 | YOUR LUCK | SECRET RARE | 1 | #14 | OK |
| F-027 | F027 | FATE ROLL | SECRET RARE | 1 | #11 | OK |
| F-028 | F028 | BAD LUCK | SECRET RARE | 1 | #13 | OK |
| F-029 | F029 | POISON | SECRET RARE | 1 | #4 | OK |
| F-030 | F030 | ROBBED | SECRET RARE | 1 | #6 | OK |

## Pre-Print Sign-Off Items
- [ ] **Basic order confirmed:** Review A-003/A-004, A-014/A-015, A-021/A-022, A-025/A-026 (logical tier order vs strict alphabetical).
- [ ] **Premium order confirmed:** Review A-028 (DEFENCE D5) → A-029 (DEFENCE D10) (numeric order vs ASCII alphabetical).
- [ ] **Printed sticker format chosen:** [ ] A-028 vs [ ] A028 (app accepts both, case-insensitive, 3 digits).
- [ ] **Sticker dimensions & corner placement verified:** Upper-right corner does not obscure title, rules, or artwork.
- [ ] **Fate F-005 (Choose Your Fate:):** Confirm artwork & effect entry before digital Fate deck inclusion; confirm 49 vs 50 copy count.

## Prototype Sticker Playtest Log
| Test Scenario | Expected Result | Pass/Fail | Notes |
|---|---|---|---|
| Scan clear A-028 sticker | Resolves to A-028 · DEFENCE D5 (PREMIUM) | [ ] | |
| Scan blurry / glared / wrong card | Clean error + manual fallback (no unrelated card applied) | [ ] | |
| Enter A028, 028, A-028 | All resolve identically to A-028 | [ ] | |
| Enter F001, 001, F-001 | All resolve identically to F-001 (No Weakness) | [ ] | |
| Enter A28, F1, A-999, F-999 | Explicit format/unassigned error, Confirm disabled | [ ] | |
| Play ATTACK X1 (A-005) / ATTACK X2 (A-006) | Center-of-table Character Card prompt appears (no QR claim) | [ ] | |
| Play other Action Cards | No Character Card prompt appears | [ ] | |
| Duplicate tokenized Character QR claim on 2nd account | Blocked (lreadyClaimed); tabletop play still works | [ ] | |
