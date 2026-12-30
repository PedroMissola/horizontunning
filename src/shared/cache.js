'use strict';

const { LRUCache } = require('lru-cache');

function createCache(options = {}) {
    return new LRUCache({
        max: options.max || 500,
        ttl: options.ttl || 5 * 60 * 1000,
        updateAgeOnGet: false
    });
}

const catalogCache = createCache({
    max: 500,
    ttl: 5 * 60 * 1000
});

function clearCatalogCache() {
    catalogCache.clear();
}

module.exports = {
    catalogCache,
    createCache,
    clearCatalogCache
};
