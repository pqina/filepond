import { it, describe, expect, beforeEach, afterEach } from 'vitest';
import { xhr, getResponseHeaderValue } from '../../src/utils/xhr.js';
import { MockXhr } from 'mock-xmlhttprequest';

describe('xhr', function () {
    let mockXhr;

    beforeEach(function () {
        mockXhr = MockXhr;
        globalThis.XMLHttpRequest = mockXhr;
    });

    afterEach(function () {
        delete globalThis.XMLHttpRequest;
        mockXhr.onSend = null;
    });

    it('should kebab case request header name', () =>
        new Promise((done) => {
            mockXhr.onSend = (req) => {
                expect(
                    req.requestHeaders
                        .getAll()
                        .split(':')
                        .map((s) => s.trim())
                        .pop()
                ).to.equal('baz');
                done();
            };

            xhr('http://test', {
                headers: {
                    fooBar: 'baz',
                },
            });
        }));
});

describe('getResponseHeaderValue', function () {
    it('should get the content-type header value', () => {
        const exampleResponseHeaders = `accept-ranges: bytes
access-control-allow-headers: Server, x-goog-meta-frames, Content-Length, Content-Type, Range, X-Requested-With, If-Modified-Since, If-None-Match
access-control-allow-origin: *
access-control-expose-headers: Server, x-goog-meta-frames, Content-Length, Content-Type, Range, X-Requested-With, If-Modified-Since, If-None-Match
cache-control: public, max-age=86400
cdn-cache: HIT
cdn-cachedat: 12/01/2026 17:06:50
cdn-edgestorageid: 879
cdn-fileserver: 1331
cdn-proxyver: 1.74
cdn-pullzone: 7118229
cdn-requestcountrycode: NL
cdn-requestid: 2cd8e032f820fee39796bd47903fd642
cdn-requestpullcode: 206
cdn-requestpullsuccess: True
cdn-requesttime: 0
cdn-status: 200
cdn-storageserver: UK-317
content-length: 456982
content-type: image/jpeg
date: Wed, 02 Dec 2026 08:14:56 GMT
last-modified: Tue, 01 Dec 2026 17:01:34 GMT
server: BunnyCDN-AMS1-1056
x-bunny-deploy: 1a574ea5`;
        const value = getResponseHeaderValue('content-type', exampleResponseHeaders);
        expect(value).to.equal('image/jpeg');
    });
});
