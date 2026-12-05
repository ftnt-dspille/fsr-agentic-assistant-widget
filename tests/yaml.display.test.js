"use strict";

// The YAML pane shows a tidied copy of the playbook (designer layout and
// identity noise hidden, tokenised for colouring and a hanging indent). It is
// display-only: Copy, Check & fix, Diagnose and Create must use the FULL text.

global.jasmine = global.jasmine || {};
require("angular");
require("angular-mocks");
angular.module("cybersponse", []); // eslint-disable-line no-undef

require("../widget/widgetAssets/js/fsrPbRender.js");
require("../widget/view.controller.js");
require("../widget/widgetAssets/js/fsrPbCards.service.js");
require("../widget/widgetAssets/js/fsrPbTranscript.service.js");
require("../widget/widgetAssets/js/fsrPbEntityCards.service.js");
require("../widget/widgetAssets/js/fsrPbHtml.service.js");
require("../widget/widgetAssets/js/fsrPbYaml.service.js");
require("../widget/widgetAssets/js/fsrPbExport.service.js");
require("../widget/widgetAssets/js/fsrPbMarkdown.service.js");

const widgetInfo = require("../widget/info.json");
const viewCtrlName = `${widgetInfo.name}${widgetInfo.version.replace(/\./g, "")}DevCtrl`;
const ng = window.angular; // eslint-disable-line no-undef

const FULL = [
  "collection: 00 - FSR Studio",
  "description: ''",
  "visible: true",
  "playbooks:",
  "- name: Investigate",
  "  uuid: f92857af-f627-4c27-83dc-cb46140240ef",
  "  is_active: true",
  "  trigger_step_id: start",
  "  steps:",
  "  - type: connector",
  "    name: Check Collector",
  "    pickFromTenant: false",
  "    params:",
  "      description: keep me",
  "      ips: '{{ vars.input.records[0].destinationIp }}'",
  "    uuid: 27313afc-f396-50a1-a7a5-669c71685b11",
  "    top: '1030'",
  "    left: '200'",
  "  - uuid: 83e3fc84-344e-5b8c-aacf-4d64e732d5a1",
  "    type: find_record",
  "    name: Find Prior",
  "    limit: 20",
  "    top: '380'",
  "    left: '200'",
].join("\n");

const text = (lines) => lines.map((l) =>
  " ".repeat(l.indent) + l.dashStr + (l.key !== null ? l.key + ":" : "") + (l.val ? (l.key !== null ? " " : "") + l.val : "")).join("\n");

function make(extraLocals) {
  let $q, $rootScope, $controller, $timeout, svc;
  const calls = { validate: [], analyze: [] };
  const agentStub = {
    connectorName: "fsr-playbook-builder",
    resolveConnector: () => $q.when({ name: "x", version: "1", configId: "c" }),
    modeInfo: () => ({ mode: "mock", mock_scenario: "happy_path" }),
    chatHistory: () => $q.when({ turns: [] }),
    listSessions: () => $q.when({ sessions: [] }),
    chatTurn: () => $q.defer().promise,
    chatPoll: () => $q.when({ frames: [] }),
    validateYamlLive: (cfg, yaml) => { calls.validate.push(yaml); return $q.when({ ok: true }); },
    analyzePlaybook: (cfg, yaml) => { calls.analyze.push(yaml); return $q.when({ ok: true, diagnostics: [] }); },
  };
  ng.mock.module("cybersponse", ($provide) => {
    $provide.value("fsrPbAgentService", agentStub);
    $provide.value("config", {});
  });
  ng.mock.inject((_$controller_, _$rootScope_, _$q_, _$timeout_, fsrPbYamlService) => {
    $controller = _$controller_; $rootScope = _$rootScope_; $q = _$q_; $timeout = _$timeout_; svc = fsrPbYamlService;
  });
  const $scope = $rootScope.$new();
  $controller(viewCtrlName, Object.assign({ $scope }, extraLocals || {}));
  $timeout.flush();
  return { $scope, calls, svc, digest: () => $rootScope.$digest() };
}

describe("fsrPbYamlService.displayLines", () => {
  test("hides uuid, top, left, trigger_step_id, pickFromTenant false and empty description", () => {
    const { svc } = make();
    const out = text(svc.displayLines(FULL));
    expect(out).not.toMatch(/uuid:/);
    expect(out).not.toMatch(/\btop:/);
    expect(out).not.toMatch(/\bleft:/);
    expect(out).not.toMatch(/trigger_step_id/);
    expect(out).not.toMatch(/pickFromTenant/);
    expect(out).not.toMatch(/^description: ''/m);
  });

  test("keeps real content, including a non-empty description", () => {
    const { svc } = make();
    const out = text(svc.displayLines(FULL));
    expect(out).toMatch(/collection: 00 - FSR Studio/);
    expect(out).toMatch(/description: keep me/);
    expect(out).toMatch(/ips: '\{\{ vars.input.records\[0\].destinationIp \}\}'/);
    expect(out).toMatch(/limit: 20/);
  });

  test("a hidden first key of a list item hands its dash to the next line", () => {
    const { svc } = make();
    const find = svc.displayLines(FULL).find((l) => l.key === "type" && l.val === "find_record");
    expect(find.dashes).toBe(1);
    expect(find.indent).toBe(2);
  });

  test("pickFromTenant true, a non-numeric top and a non-uuid uuid are kept", () => {
    const { svc } = make();
    const out = text(svc.displayLines("a:\n  pickFromTenant: true\n  top: 'high'\n  uuid: not-a-uuid"));
    expect(out).toMatch(/pickFromTenant: true/);
    expect(out).toMatch(/top: 'high'/);
    expect(out).toMatch(/uuid: not-a-uuid/);
  });

  test("tokenises value kinds and a hanging indent for wrapping", () => {
    const { svc } = make();
    const l = svc.displayLines("  ips: '{{ x }}'\n  n: 3\n  b: true\n  s: 'a'");
    expect(l.map((x) => x.kind)).toEqual(["tpl", "num", "lit", "str"]);
    expect(l[0].hang).toBe(2);
    expect(l[0].pad).toBe(2);
  });
});

describe(`${viewCtrlName} - the display filter never reaches Copy, Check or Diagnose`, () => {
  test("pane lines hide noise while currentYaml stays full", () => {
    const { $scope } = make();
    $scope.currentYaml = FULL;
    expect(text($scope.yamlDisplayLines())).not.toMatch(/uuid:/);
    expect($scope.yamlDisplayLines()).toBe($scope.yamlDisplayLines()); // stable between digests
    expect($scope.currentYaml).toBe(FULL);
  });

  test("copyYaml writes the full YAML, uuid and layout included", () => {
    let written = null;
    const stubWindow = Object.create(window); // eslint-disable-line no-undef
    stubWindow.navigator = { clipboard: { writeText: (t) => { written = t; } } };
    const { $scope } = make({ $window: stubWindow });
    $scope.currentYaml = FULL;
    $scope.copyYaml();
    expect(written).toBe(FULL);
    expect(written).toMatch(/uuid: f92857af/);
    expect(written).toMatch(/top: '1030'/);
  });

  test("Check validates the full YAML", () => {
    const { $scope, calls, digest } = make();
    $scope.currentYaml = FULL;
    $scope.viewState = "idle";
    $scope.checkAndFix();
    digest();
    expect(calls.validate).toEqual([FULL]);
  });

  test("Diagnose analyses the full YAML", () => {
    const { $scope, calls, digest } = make();
    $scope.currentYaml = FULL;
    $scope.viewState = "idle";
    $scope.diagnoseAndFix();
    digest();
    expect(calls.analyze).toEqual([FULL]);
  });
});

describe("the narrow-pane labels keep the full button text in the DOM", () => {
  // The docubot kit and the live sanity read the push button's textContent
  // ("Apply to designer" / "Create Playbook"); a short visible label must not
  // replace it.
  const html = require("fs").readFileSync(require("path").join(__dirname, "../widget/view.html"), "utf8");
  test("yaml-push carries both the full and the short label", () => {
    const btn = html.slice(html.indexOf('data-testid="yaml-push"'), html.indexOf('data-testid="yaml-push"') + 900);
    expect(btn).toMatch(/'Apply to designer' : 'Create Playbook'/);
    expect(btn).toMatch(/class="yb-short"/);
  });
});
