/**
 * verdictCard.alertRecord.test.js -- a finding that rests only on a read of the
 * alert record the analyst has open is labelled on the verdict card, so no one
 * reads it as backed by a lookup. The label follows the framework's per-finding
 * flag and nothing else: the claim's wording never decides it.
 */
describe('verdict card: findings that rest on the alert record', function () {
    var normalize;
    beforeAll(function () {
        normalize = require('../widget/widgetAssets/js/fsrPbRender.js').normalizeVerdictCard;
    });
    function flags(findings) {
        return normalize({ id: 'v', disposition: 'suspicious', findings: findings })
            .findings.map(function (f) { return f.fromAlertRecord; });
    }

    it('marks exactly the findings the framework flagged', function () {
        expect(flags([
            { claim: 'The peer is the known VPN peer', evidence: ['rec1'], alert_record_only: true },
            { claim: 'The gate logged six flaps', evidence: ['gate1'] },
            { claim: 'Both', evidence: ['rec1', 'gate1'], alert_record_only: false }
        ])).toEqual([true, false, false]);
    });

    it('takes only a true flag: strings, numbers and look-alike keys do not count', function () {
        expect(flags([
            { claim: 'a', evidence: ['r'], alert_record_only: 'true' },
            { claim: 'b', evidence: ['r'], alert_record_only: 1 },
            { claim: 'c', evidence: ['r'], from_alert_record: true },
            { claim: 'd', evidence: ['r'] }
        ])).toEqual([false, false, false, false]);
    });

    it('never reads the claim text', function () {
        expect(flags([{ claim: 'From the alert record: the alert says so', evidence: ['gate1'] }]))
            .toEqual([false]);
    });

    it('leaves the claim and evidence of a flagged finding as they were', function () {
        var f = normalize({
            id: 'v', findings: [{ claim: 'c', evidence: ['rec1'], alert_record_only: true }]
        }).findings[0];
        expect(f.claim).toBe('c');
        expect(f.evidence).toEqual([{ id: 'rec1', missing: false }]);
    });
});
