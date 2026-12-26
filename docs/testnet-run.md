# Public testnet run

BSC testnet, chain 97. Factory [0x26002cb7…](https://testnet.bscscan.com/address/0x26002cb7C3741AA1982d51Eae38d9BB610F47D73). One operator ran every wallet by script. Tickets were paid in the test USD that Flap's testnet Portal accepts; it has no value.

Open sale to try: [Open Ledger](https://blackball-seven.vercel.app/#desk), [0xDd7436a8…](https://testnet.bscscan.com/address/0xDd7436a8b5d3aDf318093221A2cA758c3D2Adc0b)

The run took place on 26 December 2026. It stopped three times and continued from the last finished step: a node had a full queue, another refused a simulation, and [one trade](https://testnet.bscscan.com/tx/0x33e4802773ba7b6be3aebf3387e31ee7bbd1d02225fe2bb47ef0698f1d94c9a2) ran out of gas. That failed trade is not in the table.

| Step | Result | Transaction |
|---|---|---|
| Deploy | factory [0x26002cb7…](https://testnet.bscscan.com/address/0x26002cb7C3741AA1982d51Eae38d9BB610F47D73), [verified source](https://repo.sourcify.dev/97/0x26002cb7C3741AA1982d51Eae38d9BB610F47D73) | [0xf024ad15…](https://testnet.bscscan.com/tx/0xf024ad150ca22712e777a75ec2e904b6963b9ebb5c8a7460289eafd7e2934343) |
| Relayer | [0xd2608B3f…](https://testnet.bscscan.com/address/0xd2608B3f1002D20EecC0A8Fc8c383a65ab320689) holds the gas for the secret votes |  |
| Open the sale | [0x7Fd169c7…](https://testnet.bscscan.com/address/0x7Fd169c70A88E9099C2DB4dEBE6578EE653A1e3D), [on the site](https://blackball-seven.vercel.app/?sale=0x7Fd169c70A88E9099C2DB4dEBE6578EE653A1e3D#desk) | [0xe29d3327…](https://testnet.bscscan.com/tx/0xe29d33272f44e39f47db2a3894e91d4eec1d6db2553405619dbe21b993635f16) |
| Ticket 1 | sold | [0x0ec78ab7…](https://testnet.bscscan.com/tx/0x0ec78ab702fab909c56c44a1f3750021d42ceea8ecaf84fe21e10406ee7dc42c) |
| Ticket 2 | sold | [0x8e1ef1ad…](https://testnet.bscscan.com/tx/0x8e1ef1ad0b35f3ffc0fd5dfb1dfd20f0c1f4810d1c407edc28d107afe68cf675) |
| Ticket 3 | sold | [0x5c2bd285…](https://testnet.bscscan.com/tx/0x5c2bd2852256478c279f874bf33da6819f9568e6a9d319e50cdb2a1c7afd081d) |
| Ticket 4 | sold | [0x6c544f68…](https://testnet.bscscan.com/tx/0x6c544f68412e8d91a708a5a903f6fa05533ee152c9c39701feb3f468575026ef) |
| Ticket 5 | sold | [0x28751067…](https://testnet.bscscan.com/tx/0x287510671df28e96e7da896e4ba1736cf5f0b17dd06d5171a2d65b7123444389) |
| Ticket 6 | sold | [0x0f500686…](https://testnet.bscscan.com/tx/0x0f500686dd7bb91083729bc7ae9a98f6866df8c768d7477075ca762d7e145688) |
| Ticket 7 | sold | [0x152cfe0b…](https://testnet.bscscan.com/tx/0x152cfe0be3a48e355a4463537301384e8e921a942d43a2aa8c5605ee380c4d6d) |
| Ticket 8 | sold | [0x0c2ffd5d…](https://testnet.bscscan.com/tx/0x0c2ffd5d849d5e07f3886898fc462d11cee3c42923de61c5a530bb2fa360fcd2) |
| Ticket 9 | sold | [0x920a49fc…](https://testnet.bscscan.com/tx/0x920a49fc47d60cb6a66472445000a3c44e4ad3eabb21db50ce65fea868db57fd) |
| Ticket 10 | the last one, which launches the token on Flap | [0xce3ea0bd…](https://testnet.bscscan.com/tx/0xce3ea0bd6ea58eb0f581390a8b9021436d820573794735ce9d56c7f441ec8b0f) |
| Token | [0x6bf674Ee…](https://testnet.bscscan.com/address/0x6bf674Ee1D7e1474a1302f07eB19c48617387777) |  |
| Trade tax | sent to the sale after 7 router trades | [0x979e62e1…](https://testnet.bscscan.com/tx/0x979e62e14608458249bd207d30d240c7ff9d1f4bd730dca5759eeaa8021e5e2e) |
| Creator asks | 341.5768 test USD | [0x948e7667…](https://testnet.bscscan.com/tx/0x948e7667fdde90897b1c079424468fa749550eaa68d53be570dd3156b24a71b6) |
| Black ball 1 | sent by the relayer | [0xe9abbcc6…](https://testnet.bscscan.com/tx/0xe9abbcc6539e852f06b529b624b175ddf7536b0665d97a39bfcc47f7443a3dfd) |
| Black ball 2 | sent by the relayer | [0x7fe5cef5…](https://testnet.bscscan.com/tx/0x7fe5cef50456b1cb60cd23094dbc4b9e9a5173515803be2aae7733de447584aa) |
| Black ball 3 | sent by the relayer | [0x149ae102…](https://testnet.bscscan.com/tx/0x149ae102e401fe82767756f5fbc723302a1a9fb4a41d3b3ea78f33ccc2a3a67e) |
| Same ball again | refused |  |
| Settle | blocked; the creator gets nothing | [0xdc0b1088…](https://testnet.bscscan.com/tx/0xdc0b108844d2dae2aae62299c80f786892bef70f0af8e392321ab352c62674d3) |
| Backer claims | 34.1577 test USD | [0x840809e9…](https://testnet.bscscan.com/tx/0x840809e9282a202abd3f0f38e408770144483424181443af0ef2a3717dd192f2) |
| Sale for visitors | [0xDd7436a8…](https://testnet.bscscan.com/address/0xDd7436a8b5d3aDf318093221A2cA758c3D2Adc0b), open until 9 February 2027 | [0x93ab0b07…](https://testnet.bscscan.com/tx/0x93ab0b07cec7aed4b3afb492cdb39c30a3060ccd2afae1471e5321f91cd5152f) |
