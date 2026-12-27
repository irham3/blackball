# Public testnet run

BSC testnet, chain 97. Factory [0xd95291C8…](https://testnet.bscscan.com/address/0xd95291C86793Af5141a3628aE0a628d473F8B139). One operator ran every wallet by script. Tickets were paid in the test USD that Flap's testnet Portal accepts; it has no value.

Open sale to try: [Open Ledger](https://blackball-app.pages.dev/app), [0xc2aEBb4b…](https://testnet.bscscan.com/address/0xc2aEBb4ba9171dDDfC83B8fcf7363804e1d877f5)

The run took place on 26 December 2026. It stopped several times while buying tickets, because the public nodes had full queues, and continued from the last finished step.

It replaces a run from earlier that day on a factory at [0x26002cb7…](https://testnet.bscscan.com/address/0x26002cb7C3741AA1982d51Eae38d9BB610F47D73). There, the third vote came from ticket 10 and its proof was shorter than the others, which gave part of the voter away ([what went wrong](../THREAT-MODEL.md#fixed-on-26-december-2026)). In this run ticket 10 votes third again, and the script compares all three votes on chain.

| Step | Result | Transaction |
|---|---|---|
| Deploy | factory [0xd95291C8…](https://testnet.bscscan.com/address/0xd95291C86793Af5141a3628aE0a628d473F8B139), [verified source](https://repo.sourcify.dev/97/0xd95291C86793Af5141a3628aE0a628d473F8B139) | [0xec08bdf3…](https://testnet.bscscan.com/tx/0xec08bdf3cd4b6e89d5007fd0744c30399d6c1b82258dd52514cace65b80d292a) |
| Relayer | [0xd2608B3f…](https://testnet.bscscan.com/address/0xd2608B3f1002D20EecC0A8Fc8c383a65ab320689) holds the gas for the secret votes |  |
| Open the sale | [0x0F89c7ec…](https://testnet.bscscan.com/address/0x0F89c7ecAD3232E565472bd72a965b42122D6F17), [on the site](https://blackball-app.pages.dev/app?sale=0x0F89c7ecAD3232E565472bd72a965b42122D6F17#desk) | [0x9265e324…](https://testnet.bscscan.com/tx/0x9265e324b102d3380aefd82be3337d51cb3341023fc15fbbb58c9ebbaaade376) |
| Ticket 1 | sold | [0x8fa21112…](https://testnet.bscscan.com/tx/0x8fa211128a31ce51569308c8da94946d9854e0fb5a81584e66fad0ebe8e8cb75) |
| Ticket 2 | sold | [0x09883f11…](https://testnet.bscscan.com/tx/0x09883f1161f7e5aec93447a13934641dd8ebf94dc99695b9f79a9bd4e1b6500b) |
| Ticket 3 | sold | [0xc3db3dd8…](https://testnet.bscscan.com/tx/0xc3db3dd865d7361d200eaa4f78c6d84455f923ce7c22d7c2a0e6a3a8c6a1e3eb) |
| Ticket 4 | sold | [0x25b74076…](https://testnet.bscscan.com/tx/0x25b74076ac5d7b584c5f3826fd1d528a08900fa3912d22508045e9e09bf1b5c4) |
| Ticket 5 | sold | [0xcf123aa1…](https://testnet.bscscan.com/tx/0xcf123aa1cae0e710300d33eb738de2ac95a6bf211dfa482366095c835efa15e5) |
| Ticket 6 | sold | [0xef0d87fc…](https://testnet.bscscan.com/tx/0xef0d87fc7d48268ab4fb471ed52f2ef9665860b9a7410be1b9ffdc7e3f5848a0) |
| Ticket 7 | sold | [0xaf1b49e8…](https://testnet.bscscan.com/tx/0xaf1b49e8b1f35d1c3db758123d0b9993eb2028ab952085fff7fbef5b2e701da6) |
| Ticket 8 | sold | [0x0e75eb5b…](https://testnet.bscscan.com/tx/0x0e75eb5bb94d76d349fe1715299c9016154f6655216c3743cbb51cc0d6e06d43) |
| Ticket 9 | sold | [0xcf7ab8b4…](https://testnet.bscscan.com/tx/0xcf7ab8b449a8a20948084f04a15054fa152ce25e9326319442f675a0933ccdb1) |
| Ticket 10 | the last one, which launches the token on Flap | [0xdee1eed8…](https://testnet.bscscan.com/tx/0xdee1eed8f8cca955a6c7b8542407d48d9e0c74e3659ff909e1ea2035c8ed7c71) |
| Token | [0xb0269C02…](https://testnet.bscscan.com/address/0xb0269C021a323CDd25033ef0cd29187e71597777) |  |
| Trade tax | sent to the sale after 6 router trades | [0xe7b31ec6…](https://testnet.bscscan.com/tx/0xe7b31ec60921574e18328550cdb11654eaaec94db9b008d0d6d38831da0043ed) |
| Creator asks | 1,646.5572 test USD | [0xa3ede3a5…](https://testnet.bscscan.com/tx/0xa3ede3a546847a41dba3c7e152d8fb686ef1995eec13ac85d134f424c9803d5e) |
| Black ball 1 | sent by the relayer | [0xc61bf915…](https://testnet.bscscan.com/tx/0xc61bf915aad684a87eb017d793e752840aefce43f01c3a378ad8f1656093a19c) |
| Black ball 2 | sent by the relayer | [0x15cccad3…](https://testnet.bscscan.com/tx/0x15cccad3ecbbe4625eb5c7f524f1f29f4fd586be4e3f53dcef75a953fbc9af98) |
| Black ball 3 | sent by the relayer | [0xac1bf9a1…](https://testnet.bscscan.com/tx/0xac1bf9a17c876d6ba66724d92e7fa76a787a07053de1f5755fb05a8ea6e1e679) |
| Same shape | all three votes are 4 levels, 452 bytes |  |
| Same ball again | refused |  |
| Settle | blocked; the creator gets nothing | [0xfef70ced…](https://testnet.bscscan.com/tx/0xfef70ced4010ac9c1cba660707e8ef8ae834b2f8cda0a6be89e7675c40a2f66e) |
| Backer claims | 164.6557 test USD | [0x04861286…](https://testnet.bscscan.com/tx/0x04861286affb21d57c9212d47876e09fca25d2a65ee1f01c07fac34c8d77326a) |
| Sale for visitors | [0xc2aEBb4b…](https://testnet.bscscan.com/address/0xc2aEBb4ba9171dDDfC83B8fcf7363804e1d877f5), open until 9 February 2027 | [0x39875cdf…](https://testnet.bscscan.com/tx/0x39875cdf18ea2d2e66d28e80516abafbed206cb11503b9ba864994eb46cf75d8) |
