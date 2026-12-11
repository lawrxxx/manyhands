# Demo video script (1:41)

Narration recorded with ElevenLabs; visuals are real captures: the web app
reading the live v3 realms on onyx-1, gnoweb, GPAS, and output from
`scripts/test-integration.sh`. Captions: `docs/demo/manyhands-demo.srt`.

| time | screen | narration |
| --- | --- | --- |
| 0:00 | Title card | Grant programs pay in milestones. But usually one admin controls the money, and can pay early, pay twice, or not pay at all. This is manyhands. |
| 0:10 | Three-realm diagram | manyhands splits every grant across three independent gno.land realms. The registry holds the money in escrow. Verification records the reviewer's decision. Completion lets the grantee claim. None of them trusts the others: the registry only moves money when the right realm calls it. |
| 0:29 | App landing page | Here's the live app on the Onyx testnet. Everything on screen is read straight from the realms. |
| 0:35 | Dashboard (6 funded, 3 paid, 3 refunded, fully backed) | Six milestones funded with real GNOT. Three paid out, three refunded, nothing left held. And the app checks that the registry's bank balance matches its own books. |
| 0:46 | MS-0005, paid | This milestone was funded, approved by its reviewer through the verification realm, then claimed through the completion realm. The registry paid the grantee in the same transaction. |
| 0:57 | MS-0006, rejected and refunded | This one was rejected. The funder was refunded automatically, in the same transaction as the decision. |
| 1:04 | Payment history with tx links | Every step links to its transaction, so anyone can check it on chain. |
| 1:09 | gnoweb registry page | The realms are public on gno.land. Anyone can read their state and their source. |
| 1:15 | GPAS: passed | And all four packages passed gno.land's automated package checks. |
| 1:20 | Integration test: refused calls | The rules live in the realms, not in the web page. On a real gno.land node, a stranger can't approve. The reviewer can't skip the verification realm. A deployed attacker realm can't forge a payout. And a grantee can't claim twice. |
| 1:35 | Closing card with links | manyhands. Independent realms. One shared outcome. |
