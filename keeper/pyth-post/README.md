# pyth-post (VPS only)

Posts verified Pyth updates for feeds Pyth doesn't publish on devnet (Brent oil) into a push-feed account.

Setup on the VPS (Node 22), in a separate folder:

    npm i @pythnetwork/pyth-solana-receiver@0.17.0 @pythnetwork/hermes-client@3.1.0 @solana/web3.js @coral-xyz/anchor

Node 22 workaround: jito-ts's nested `@solana/web3.js@1.77.4` requires `rpc-websockets/dist/lib/client(.js)` and
`.../client/websocket(.js)`, but its nested `rpc-websockets@7.11.2` only ships `.cjs`. Add two one-line shims:

    R=node_modules/jito-ts/node_modules/rpc-websockets/dist/lib
    echo 'module.exports = require("./client.cjs");' > $R/client.js
    echo 'module.exports = require("./websocket.cjs");' > $R/client/websocket.js

Run: `PYTH_API_KEY=… PAYER_KEYPAIR=… FEED_ID=0x… [SHARD=0] [PYTH_SET=default|pro] [LOOP_SECS=60] node post-feed.cjs`.
