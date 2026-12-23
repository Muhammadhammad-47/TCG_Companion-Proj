-- ====================================================================
-- CHU YI TCG: CANONICAL CARD CODES & ONE-TIME CHARACTER QR CLAIMS
-- Additive migration — does NOT alter existing gameplay tables.
-- Run in Supabase SQL Editor.
-- ====================================================================

-- 1. CANONICAL CARDS (Shared permanent identifiers: A-001..A-048, F-001..F-030)
create table if not exists public.canonical_cards (
  code text primary key check (code ~ '^[AF]-[0-9]{3}$'),
  manual_code text not null check (manual_code ~ '^[AF][0-9]{3}$'),
  card_group text not null check (card_group in ('ACTION', 'FATE')),
  pack text not null check (pack in ('BASIC', 'PREMIUM', 'FATE')),
  name text not null,
  type text not null,
  element text,
  rarity text,
  quantity integer not null default 1,
  cost_et integer not null default 0,
  description text not null default '',
  requires_physical_character_prompt boolean not null default false,
  is_active boolean not null default true,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.canonical_cards enable row level security;

drop policy if exists "Anyone can view active canonical cards" on public.canonical_cards;
drop policy if exists "Admins can manage canonical cards" on public.canonical_cards;

create policy "Anyone can view active canonical cards"
  on public.canonical_cards for select using (is_active = true);

create policy "Admins can manage canonical cards"
  on public.canonical_cards for all
  using (exists (select 1 from public.profiles where id = auth.uid() and is_admin = true));

-- Seed Action Cards (A-001 to A-048) per ACTION CARDS CODING - Sheet1.csv
insert into public.canonical_cards (code, manual_code, card_group, pack, name, type, element, quantity, cost_et, description, requires_physical_character_prompt)
values
  ('A-001', 'A001', 'ACTION', 'BASIC', 'ABANDON', 'OTHER', null, 3, 0, 'Break your alliance or servitude cleanly without receiving the -40 HP penalty (3+ players only). (0 ET)', false),
  ('A-002', 'A002', 'ACTION', 'BASIC', 'ANTIDOTE X1', 'HEAL', null, 5, 0, 'Removes 1 Poison card. (0 ET)', false),
  ('A-003', 'A003', 'ACTION', 'BASIC', 'ANTIDOTE X2', 'HEAL', null, 2, 0, 'Removes 2 Poison cards.', false),
  ('A-004', 'A004', 'ACTION', 'BASIC', 'ANTIDOTE FULL', 'HEAL', null, 2, 0, 'Cures all poison cards.', false),
  ('A-005', 'A005', 'ACTION', 'BASIC', 'ATTACK X1', 'ATTACK', null, 10, 1, 'Standard combat attack. An Attack X1 is only functional if the player has Character Card Moves. Strictly allows the player to have only one turn regardless if the attack is successful or not. (Costs 1 ET)', true),
  ('A-006', 'A006', 'ACTION', 'BASIC', 'ATTACK X2', 'ATTACK', null, 2, 2, 'Attack X2 only allows the player to have two turns regardless if the attack is successful or not. An Attack X1/X2 is only functional if the player has Character Card Moves. However, if the player uses their Retreat Card, they will not receive two attacks. The whole Attack X2 is forfeited and the turn goes to the next player. (Costs 2 ET)', true),
  ('A-007', 'A007', 'ACTION', 'BASIC', 'BACK STAB', 'OTHER', null, 4, 1, 'Break your alliance or servitude cleanly without receiving the -40 HP penalty AND launch an immediate surprise attack against your ex-ally (3+ players only). Bypasses defenses and shields. (1 ET)', false),
  ('A-008', 'A008', 'ACTION', 'BASIC', 'BOOMERANG', 'DEFENSE', null, 1, 0, 'Defender reactive card: On successful defense or 6+ roll, reflects 100% attack damage back to attacker.', false),
  ('A-009', 'A009', 'ACTION', 'BASIC', 'DEFENCE BASIC', 'DEFENSE', null, 10, 0, 'Reduces incoming damage by 25%.', false),
  ('A-010', 'A010', 'ACTION', 'BASIC', 'DEFENCE COUNTER', 'DEFENSE', null, 3, 0, '0% damage taken, reflect 25% back.', false),
  ('A-011', 'A011', 'ACTION', 'BASIC', 'DODGE BASIC', 'DEFENSE', null, 3, 0, 'Evade all incoming attack damage.', false),
  ('A-012', 'A012', 'ACTION', 'BASIC', 'FIRE FLAME X1', 'ATTACK', 'FIRE', 6, 1, 'On a successful attack, deals -10 HP and burns opponent (-10 HP each turn until doubles are rolled). Prompt asks to roll to extinguish before each turn (1 ET).', false),
  ('A-013', 'A013', 'ACTION', 'BASIC', 'HEAL H10', 'HEAL', null, 5, 0, 'Restores +10 HP. (0 ET)', false),
  ('A-014', 'A014', 'ACTION', 'BASIC', 'HEAL H20', 'HEAL', null, 2, 0, 'Restores +20 HP. (0 ET)', false),
  ('A-015', 'A015', 'ACTION', 'BASIC', 'HEAL CLEAN + RESTORE', 'HEAL', null, 1, 0, 'Cleanses all poison and restores +20 HP.', false),
  ('A-016', 'A016', 'ACTION', 'BASIC', 'LIGHTNING X1', 'ATTACK', 'LIGHTNING', 5, 1, 'On a successful attack, the defendant will receive -10 HP and the attacker receives another turn. If not successful, nothing happens (1 ET).', false),
  ('A-017', 'A017', 'ACTION', 'BASIC', 'POISON X1', 'ATTACK', 'POISON', 6, 0, 'Initial damage: -10 HP from Poison X1 (-20 HP against Poison weakness: CHYNAMAN aka CHYNA, KIKO, Kat, Bee, Pooch with -10 HP one-time weakness penalty). Ongoing damage: -10 HP per turn until treated with an Antidote Card. Additional -10 HP weakness penalty activates again if another player attacks with another Poison Card. (0 ET)', false),
  ('A-018', 'A018', 'ACTION', 'BASIC', 'POISON X2', 'ATTACK', 'POISON', 2, 0, 'Initial damage: -20 HP from Poison X2 (-30 HP against Poison weakness: CHYNAMAN aka CHYNA, KIKO, Kat, Bee, Pooch with -10 HP one-time weakness penalty). Ongoing damage: -20 HP per turn until treated with an Antidote Card. Additional -10 HP weakness penalty activates again if another player attacks with another Poison Card. (0 ET)', false),
  ('A-019', 'A019', 'ACTION', 'BASIC', 'RETREAT BASIC', 'OTHER', null, 4, 0, 'Disengage or forfeit combat. Only appears if held in Action Deck. Attacker can retreat before/after roll (before Defender rolls). Defender can retreat before rolling (0 ET).', false),
  ('A-020', 'A020', 'ACTION', 'BASIC', 'REVIVE', 'OTHER', null, 1, 0, 'Used only when defeated or dies. Quit or continue note pops up: if continue, card is discarded, Action card re-appears, returns at 50% HP. (0 ET)', false),
  ('A-021', 'A021', 'ACTION', 'BASIC', 'SLEEPY X1', 'OTHER', null, 3, 0, 'Target falls asleep and skips 1 turn. Announces: "You are Asleep". (0 ET)', false),
  ('A-022', 'A022', 'ACTION', 'BASIC', 'SHIELD BASIC +25HP', 'DEFENSE', null, 5, 0, 'Grants +25 Shield barrier points. Does NOT prevent damage from Poison or Fire attacks (Poison Cards, Fire Flame, Chynaman Fire attacks, Shroomy Poison attacks, etc.). (0 ET)', false),
  ('A-023', 'A023', 'ACTION', 'BASIC', 'SOUL ALLIANCE', 'OTHER', null, 5, 0, 'Forge a Secret Soul Alliance with another player (3+ players only). Trade ET and REVIVE cards. (0 ET)', false),
  ('A-024', 'A024', 'ACTION', 'BASIC', 'TIME MACHINE', 'OTHER', null, 2, 0, 'Receive another turn immediately.', false),
  ('A-025', 'A025', 'ACTION', 'BASIC', 'VITALITY GAIN V10', 'HEAL', null, 4, 0, 'Gain vital energy to unlock Level 2 (0 ET). Requires Level 1+.', false),
  ('A-026', 'A026', 'ACTION', 'BASIC', 'VISION X1', 'OTHER', null, 3, 0, 'Target reveals Action Cards for 15s.', false),
  ('A-027', 'A027', 'ACTION', 'BASIC', 'X-CHANGE X1', 'OTHER', null, 1, 0, 'Exchange 1 Action Card with an opponent.', false),
  ('A-028', 'A028', 'ACTION', 'PREMIUM', 'DEFENCE D5', 'DEFENSE', null, 5, 0, 'Adds +5 Defense Points during incoming attack clash. (0 ET)', false),
  ('A-029', 'A029', 'ACTION', 'PREMIUM', 'DEFENCE D10', 'DEFENSE', null, 4, 0, 'Gain +10 Defense bonus. Applies if you win clash or roll 6 on defense. (0 ET)', false),
  ('A-030', 'A030', 'ACTION', 'PREMIUM', 'DEFENCE D15', 'DEFENSE', null, 3, 0, 'Gain +15 Defense bonus. Applies if you win clash or roll 6 on defense. (0 ET)', false),
  ('A-031', 'A031', 'ACTION', 'PREMIUM', 'DEFENCE D20', 'DEFENSE', null, 2, 0, 'Gain +20 Defense bonus. Applies if you win clash or roll 6 on defense. (0 ET)', false),
  ('A-032', 'A032', 'ACTION', 'PREMIUM', 'DEFENCE FULL GUARD', 'DEFENSE', null, 2, 0, 'Roll doubles to evade an attack. If Blitz Card is active 50% of the damage will be dealt. (0 ET)', false),
  ('A-033', 'A033', 'ACTION', 'PREMIUM', 'FIRE FLAME X2', 'ATTACK', 'FIRE', 2, 1, 'On a successful attack, deals -20 HP and burns opponent (-20 HP each turn until doubles are rolled). Prompt asks to roll to extinguish before each turn (1 ET).', false),
  ('A-034', 'A034', 'ACTION', 'PREMIUM', 'FREEZE X2', 'OTHER', null, 4, 0, 'Target loses 2 turns and receives -4 penalty on their dice roll. Announces: "You are frozen". (0 ET)', false),
  ('A-035', 'A035', 'ACTION', 'PREMIUM', 'HEAL H30', 'HEAL', null, 2, 0, 'Restores +30 HP (up to character max HP). (0 ET)', false),
  ('A-036', 'A036', 'ACTION', 'PREMIUM', 'HEAL H40', 'HEAL', null, 2, 0, 'Restores +40 HP.', false),
  ('A-037', 'A037', 'ACTION', 'PREMIUM', 'LIGHTNING X2', 'ATTACK', 'LIGHTNING', 2, 2, 'On a successful attack, the defendant will receive -20 HP and the attacker receives 2 extra turns. Cleanses 1 Poison card ONLY from Zombies. If not successful, nothing happens (2 ET).', false),
  ('A-038', 'A038', 'ACTION', 'PREMIUM', 'MISDIRECT BASIC', 'DEFENSE', null, 2, 1, 'Redirect an opponent attack.', false),
  ('A-039', 'A039', 'ACTION', 'PREMIUM', 'SHIELD ADVANCE +100HP', 'DEFENSE', null, 1, 0, 'Grants +100 Advanced Shield barrier points. Blocks Fire Flame attacks. (0 ET)', false),
  ('A-040', 'A040', 'ACTION', 'PREMIUM', 'SHIELD FIRE+50HP', 'DEFENSE', null, 3, 0, 'Protects your character HP from damage until it is destroyed. Win or lose, 0 damage on any fire attacks. Not immune to poison card. (0 ET)', false),
  ('A-041', 'A041', 'ACTION', 'PREMIUM', 'SHIELD SACRED PROTECTION', 'DEFENSE', null, 1, 0, 'Blocks Fire Flame attacks and takes away any poison or burns for 1 turn on a successful attack. (0 ET)', false),
  ('A-042', 'A042', 'ACTION', 'PREMIUM', 'SLEEPY X2', 'OTHER', null, 4, 0, 'Target sleeps for 2 turns and skips their turns. Announces: "You are Asleep". (0 ET)', false),
  ('A-043', 'A043', 'ACTION', 'PREMIUM', 'VAMPIRE LIFE STEAL', 'ATTACK', null, 1, 1, 'On successful attack, steals 1 ET and 10 HP from an opponent of your choice for 3 turns.', false),
  ('A-044', 'A044', 'ACTION', 'PREMIUM', 'VISION FULL', 'OTHER', null, 1, 0, 'All players reveal Action Cards for 30s.', false),
  ('A-045', 'A045', 'ACTION', 'PREMIUM', 'VITALITY GAIN V20', 'HEAL', null, 2, 0, 'Gain +20 HP vital energy to unlock Level 3 (0 ET). Note: Cannot be used until Level 2.', false),
  ('A-046', 'A046', 'ACTION', 'PREMIUM', 'VITALITY GAIN V30', 'HEAL', null, 3, 0, 'Gain +30 HP vital energy to unlock Level 4 (0 ET). Note: Cannot be used until Level 3.', false),
  ('A-047', 'A047', 'ACTION', 'PREMIUM', 'VITALITY GAIN V40', 'HEAL', null, 2, 0, 'Gain +40 HP vital energy to unlock Level 5 (0 ET). Note: Cannot be used until Level 4.', false),
  ('A-048', 'A048', 'ACTION', 'PREMIUM', 'X-CHANGE FULL', 'OTHER', null, 2, 0, 'Exchange cards with all opponents. (0 ET)', false)
on conflict (code) do update set
  name = excluded.name,
  pack = excluded.pack,
  type = excluded.type,
  element = excluded.element,
  quantity = excluded.quantity,
  cost_et = excluded.cost_et,
  description = excluded.description,
  requires_physical_character_prompt = excluded.requires_physical_character_prompt,
  updated_at = timezone('utc'::text, now());

-- Seed Fate Cards (F-001 to F-030) per FATE CARD % - Sheet1.csv
insert into public.canonical_cards (code, manual_code, card_group, pack, name, type, rarity, quantity, cost_et, description, requires_physical_character_prompt)
values
  ('F-001', 'F001', 'FATE', 'FATE', 'No Weakness', 'FATE', 'COMMON', 4, 0, 'No Weakness Shield', false),
  ('F-002', 'F002', 'FATE', 'FATE', 'Level Up', 'FATE', 'COMMON', 6, 0, 'Pick Out a Vitality Gain Card V10', false),
  ('F-003', 'F003', 'FATE', 'FATE', 'Power Steal', 'FATE', 'UNCOMMON', 3, 0, 'Choose any opponent & steal their Power', false),
  ('F-004', 'F004', 'FATE', 'FATE', 'Zombie', 'FATE', 'RARE', 2, 0, 'Affected opponent will turn into a Zombie', false),
  ('F-005', 'F005', 'FATE', 'FATE', 'Choose Your Fate:', 'FATE', 'COMMON', 5, 0, 'The dice decide. Roll to see if you resist or fall under a Kontrol attck', false),
  ('F-006', 'F006', 'FATE', 'FATE', 'Poisoned', 'FATE', 'SECRET RARE', 1, 0, 'Receive 2 Poison card.', false),
  ('F-007', 'F007', 'FATE', 'FATE', 'Robbed', 'FATE', 'SECRET RARE', 1, 0, '3 Energy Token has been stolen', false),
  ('F-008', 'F008', 'FATE', 'FATE', 'Instant Death', 'FATE', 'RARE', 2, 0, 'You died in this round', false),
  ('F-009', 'F009', 'FATE', 'FATE', 'Speed Up', 'FATE', 'UNCOMMON', 3, 0, 'Speed Up - Increase your Retreat speed by 1 point', false),
  ('F-010', 'F010', 'FATE', 'FATE', '50/50', 'FATE', 'RARE', 2, 0, 'Remove half of Action Cards for 3 turns', false),
  ('F-011', 'F011', 'FATE', 'FATE', 'CAN''T HEAL', 'FATE', 'SECRET RARE', 1, 0, 'Must roll doubles to activate any healing card for 3 turns', false),
  ('F-012', 'F012', 'FATE', 'FATE', 'No Kontrol', 'FATE', 'SECRET RARE', 1, 0, 'Affected opponents can not use Kontrol Cards entire game', false),
  ('F-013', 'F013', 'FATE', 'FATE', 'CAN''T REPLENISH', 'FATE', 'SECRET RARE', 1, 0, 'Can not replenish Action or Character Cards for 2 turns', false),
  ('F-014', 'F014', 'FATE', 'FATE', 'CAN''T LEVEL UP', 'FATE', 'SECRET RARE', 1, 0, 'Affected can not level up until all four turns has been completed', false),
  ('F-015', 'F015', 'FATE', 'FATE', 'STEAL YOUR FATE:', 'FATE', 'SECRET RARE', 1, 0, 'Randomly take 1 Action Card from your opponent''s hand.', false),
  ('F-016', 'F016', 'FATE', 'FATE', 'DECK WIPEOUT', 'FATE', 'SECRET RARE', 1, 0, 'Affected opponents must discard all Character Cards in deck and can not replenish Action cards', false),
  ('F-017', 'F017', 'FATE', 'FATE', 'FATE SWAP', 'FATE', 'SECRET RARE', 1, 0, 'Swap your current HP with your opponent''s HP.', false),
  ('F-018', 'F018', 'FATE', 'FATE', 'PHONE', 'FATE', 'SECRET RARE', 1, 0, 'Every time phone goes off you lose -10 HP', false),
  ('F-019', 'F019', 'FATE', 'FATE', 'SUCKER', 'FATE', 'SECRET RARE', 1, 0, 'Card pulls you -20 HP while all opponents receive +20 HP', false),
  ('F-020', 'F020', 'FATE', 'FATE', 'IMMORTAL', 'FATE', 'SECRET RARE', 1, 0, 'Player receives 0 damage from all attacks for 2 turn. On your 3rd turn, if your defense fail, lose 50% of your HP', false),
  ('F-021', 'F021', 'FATE', 'FATE', 'NO BLITZ', 'FATE', 'SECRET RARE', 1, 0, 'Affected opponents can not use Blitz Cards for the entirety of the game', false),
  ('F-022', 'F022', 'FATE', 'FATE', 'DECK WIPE', 'FATE', 'SECRET RARE', 1, 0, 'Affected opponent must remove half of their Actions Card from hands and cannot replenish Action Cards for 3 turns.', false),
  ('F-023', 'F023', 'FATE', 'FATE', 'JACKPOT', 'FATE', 'SECRET RARE', 1, 0, 'Roll 3 dice. If all 3 match immediately gain 3 Energy Tokens', false),
  ('F-024', 'F024', 'FATE', 'FATE', 'LUCKY STRIKE', 'FATE', 'SECRET RARE', 1, 0, 'On your next attack you automatically win the battle. This excludes Super, Kontrol, and Blitz Attacks', false),
  ('F-025', 'F025', 'FATE', 'FATE', 'DISASTER', 'FATE', 'SECRET RARE', 1, 0, 'Every active character/player -20 HP including yourself', false),
  ('F-026', 'F026', 'FATE', 'FATE', 'YOUR LUCK', 'FATE', 'SECRET RARE', 1, 0, 'You must reroll your next attack or defense roll', false),
  ('F-027', 'F027', 'FATE', 'FATE', 'FATE ROLL', 'FATE', 'SECRET RARE', 1, 0, 'Roll 1 die. 1-2 lose 20 HP/ 3-4 Recover 20 HP/ 5-6 Receive 1 Energy Token', false),
  ('F-028', 'F028', 'FATE', 'FATE', 'BAD LUCK', 'FATE', 'SECRET RARE', 1, 0, 'Your opponent must reroll their next attack roll.', false),
  ('F-029', 'F029', 'FATE', 'FATE', 'POISON', 'FATE', 'SECRET RARE', 1, 0, 'Receive one Poison Card', false),
  ('F-030', 'F030', 'FATE', 'FATE', 'ROBBED', 'FATE', 'SECRET RARE', 1, 0, 'You have been robbed. 2 energy tokens have been stolen', false)
on conflict (code) do update set
  name = excluded.name,
  rarity = excluded.rarity,
  quantity = excluded.quantity,
  description = excluded.description,
  updated_at = timezone('utc'::text, now());

-- 2. ONE-TIME CHARACTER CARD COPY QR CLAIMS (Separate from gameplay A-/F- codes)
create table if not exists public.character_card_claims (
  qr_token text primary key,
  character_id text not null,
  claimed_by uuid references auth.users(id) not null,
  claimed_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.character_card_claims enable row level security;

drop policy if exists "Authenticated users can read own claims" on public.character_card_claims;
drop policy if exists "Authenticated users can insert new claims" on public.character_card_claims;
drop policy if exists "Admins can view all claims" on public.character_card_claims;

create policy "Authenticated users can read own claims"
  on public.character_card_claims for select
  using (auth.uid() = claimed_by);

create policy "Authenticated users can insert new claims"
  on public.character_card_claims for insert
  with check (auth.uid() = claimed_by);

create policy "Admins can view all claims"
  on public.character_card_claims for select
  using (exists (select 1 from public.profiles where id = auth.uid() and is_admin = true));

-- 3. KNOWLEDGE BASE SUMMARY ENTRY (rules_knowledge)
insert into public.rules_knowledge (topic, category, keywords, short_answer, details, order_index, is_active)
select
  'Permanent Card Verification Codes (A-001 to A-048, F-001 to F-030)',
  'Cards',
  array['card code', 'card codes', 'action card code', 'fate card code', 'a-001', 'a-028', 'a028', 'f-001', 'f001', 'verification code', 'short code', 'sticker code'],
  'Action Cards use permanent codes A-001 to A-027 (Basic) and A-028 to A-048 (Premium). Fate Cards use F-001 to F-030. Enter codes with or without a dash (case-insensitive, e.g., A028 or F001). Gameplay verification is separate from Character Card QR ownership claims.',
  'Official Chu Yi TCG Card Identification System:\n- Basic Action Cards: A-001 to A-027 (27 card types, 100 copies)\n- Premium Action Cards: A-028 to A-048 (21 card types, 50 copies)\n- Future Action Cards: A-049 onward (never renumber older cards)\n- Fate Cards: F-001 to F-030 (F-001 = No Weakness)\n- Manual entry accepts case-insensitive dashed or undashed 3-digit codes (A028, a028, A-028, F001, f001, F-001).\n- Only Attack X1 (A-005) and Attack X2 (A-006) prompt players to place their physical Character Card in the center of the table (player-confirmed, no QR claim required).\n- Character Card QR codes are strictly for one-time digital ownership claiming and remain separate from gameplay card codes.',
  99,
  true
where not exists (
  select 1 from public.rules_knowledge
  where topic = 'Permanent Card Verification Codes (A-001 to A-048, F-001 to F-030)'
);
