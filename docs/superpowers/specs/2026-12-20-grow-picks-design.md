# Grow's picks for you — design (short)

## Intent
People who don't trade and never paused a SIP (Sunita, Riya, Arjun, most custom accounts) see a level
Calm Twin with nothing to act on. And spare money all goes to a liquid fund, which earns little more
than a savings account (Sunita: about ₹565 a month). Grow should suggest moving spare money into
long-term investing step by step, plus the SIP from income, with estimated ranges, for anyone.

## Decisions (from the user)
- Keep the Calm Twin's rules unchanged, so the deck's numbers stay the same (Rohan's gap is ₹1,09,605).
- Paytm Money has no STP, so we use option 1: a normal SIP from the bank. Three months of SIP money stays
  in the bank, above the emergency money; the rest waits in a liquid fund; every 3 months one tap tops
  the bank up. The pitch can mention a fully automatic version as a feature Paytm could build.
- The monthly move = spare ÷ months, rounded down to ₹100. Default 18 months, with a 6–24 month slider on
  the spare-money screen. Sunita: ₹1,78,500 ÷ 18 = ₹9,900 a month.

## Rules
- Lead fund: balanced if business, age ≥ 50, or fewer than 5 of the last 6 months with money left over;
  otherwise the Nifty 50 index fund. Both the move and the income SIP go to the lead fund.
- The income SIP = the existing suggestion; if it isn't advised, show ₹500 labelled as an example, with the reason.
- Ranges are 10-year values at the 10th / 50th / 90th percentile of real 10-year returns per fund (liquid
  for the waiting money). Also show the value if everything stayed in the liquid fund. Categories only.

## Where
- `POST /api/picks {persona, settings…, months=18, spare?}` (spare is capped at what is safe to move).
- "Grow's picks" card on the Calm Twin screen (phone + desktop); tapping a pick opens the fund detail.
- "Then grow it step by step" card with the months slider on the spare-money screen.

## Approaches considered
1. Twin invests idle money: rejected (it changes the deck's numbers).
2. Separate picks card + step plan without STP (chosen).
3. One-time lump sum of half the spare: rejected (a fall right after investing triggers the fear that makes people stop).
