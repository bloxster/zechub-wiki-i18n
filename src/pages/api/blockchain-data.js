// pages/api/blockchain-data.js
//
// Same-origin proxy for the Dashboard "Zcash Metrics" card and the Halving
// meter. Source: ZecBlock v1 API (keyless, https://zecblock.com/docs).
// Returns the Blockchair-style field names the components already read.
// ZecBlock has no ZEC/BTC price, so market_price_btc is null (shown as N/A).

const API = 'https://api.zecblock.com/v1';

async function getData(path) {
    const response = await fetch(`${API}${path}`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`ZecBlock ${path} ${response.status}`);
    return (await response.json())?.data;
}

function finiteOrNull(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', ['GET']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    try {
        const [stats, price] = await Promise.all([
            getData('/network/stats'),
            // Price is optional: the chain figures still render without it.
            getData('/network/price').catch(() => null),
        ]);
        const blocks = stats?.blockchain?.height;
        if (!Number.isSafeInteger(blocks) || blocks <= 0) {
            throw new Error('ZecBlock: invalid block height');
        }
        res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
        return res.status(200).json({
            data: {
                blocks,
                transactions_24h: finiteOrNull(stats?.blockchain?.tx24h),
                market_price_usd: finiteOrNull(price?.price),
                market_cap_usd: finiteOrNull(price?.marketCapUsd),
                market_price_btc: null,
            },
        });
    } catch (error) {
        console.error('Error fetching blockchain data:', error);
        res.setHeader('Cache-Control', 'no-store');
        return res.status(502).json({ data: null, error: 'Unable to fetch blockchain data' });
    }
}
