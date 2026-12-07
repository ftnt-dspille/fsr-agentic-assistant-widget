"use strict";

// ─── The triage → playbook brief names only investigation lookups ───────────
//
// toolsUsedInTriage() used to list EVERY tool the chat called, the assistant's own
// housekeeping included (emit_card, plan_playbook, picklist lookups), under
// "Operations used during triage (build the playbook around these)". The planner
// then hunted for connectors by those names, reported gaps, and the build turn ended
// asking instead of offering a playbook. The brief now leaves housekeeping out, says
// the names are the assistant's lookups (map each to an installed connector
// operation), and asks for the YAML even when a lookup has no connector.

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

// The REAL predicate from the service, so this test and production share one
// definition (a hand-written copy here would pass while the widget shipped
// broken).
const TRIAGE_MODULES = ["alerts", "incidents", "warrooms"];
function isTriageModule(module) {
  if (!module || typeof module !== "string") return false;
  return TRIAGE_MODULES.indexOf(module.trim()) !== -1;
}

function makeScope(opts) {
  opts = opts || {};
  let $q, $timeout, $rootScope, $controller;
  const agentStub = {
    connectorName: "connector-fsr-agentic-assistant",
    resolveConnector: () => $q.when({ name: "x", version: "1", configId: "c" }),
    modeInfo: () => ({ mode: "mock", mock_scenario: "happy_path" }),
    chatHistory: () => $q.when({ turns: [] }),
    listSessions: () => $q.when({ sessions: [] }),
    chatTurn: () => $q.defer().promise,
    chatPoll: () => $q.when({ frames: [] }),
    resolvePersona: () => $q.when(null),
    isTriageModule: opts.omitPredicate ? undefined : isTriageModule
  };
  const stateForMount = opts.record
    ? { current: { name: "viewPanel.modulesDetail" },
        params: { module: opts.record.module, id: opts.record.id } }
    : { current: { name: opts.inPlaybookEditor ? "main.playbookDetail" : "main.dashboard" },
        params: { id: "wf-9" } };
  ng.mock.module("cybersponse", ($provide) => {
    $provide.value("fsrPbAgentService", agentStub);
    $provide.value("config", opts.record ? { seedFromEntity: false } : {});
    $provide.value("$state", stateForMount);
  });
  let $httpBackend;
  ng.mock.inject((_$controller_, _$rootScope_, _$q_, _$timeout_, _$httpBackend_) => {
    $controller = _$controller_; $rootScope = _$rootScope_; $q = _$q_;
    $timeout = _$timeout_; $httpBackend = _$httpBackend_;
  });
  if (opts.inPlaybookEditor) {
    $httpBackend.whenGET(/\/api\/3\/workflows\/wf-9/).respond(200, {
      "@id": "/api/3/workflows/wf-9", uuid: "wf-9", name: "Open PB", steps: []
    });
  }
  const $scope = $rootScope.$new();
  $controller(viewCtrlName, { $scope });
  $timeout.flush();
  if (opts.inPlaybookEditor) $httpBackend.flush();
  return $scope;
}

const triageAtRest = (names) => ({
  role: "assistant",
  events: names.map((name) => ({ type: "tool_call", name }))
});

describe("triage → playbook brief", () => {
  it("leaves the assistant's housekeeping tools out", () => {
    const $scope = makeScope({ record: { module: "alerts", id: "a-1" } });
    $scope.messages = [triageAtRest(["get_record", "emit_card", "plan_playbook", "faz_search_ip", "picklist_for_field", "find_enrichment_actions", "emit_card"])];
    expect($scope.toolsUsedInTriage()).toEqual(["get_record", "faz_search_ip"]);
  });

  it("keeps a tool it does not know (an MCP server's own tool)", () => {
    const $scope = makeScope({ record: { module: "alerts", id: "a-1" } });
    $scope.messages = [triageAtRest(["vt_lookup", "get_record"])];
    expect($scope.toolsUsedInTriage()).toEqual(["vt_lookup", "get_record"]);
  });

  it("says the lookups are not connector operations and asks for the YAML regardless", () => {
    const $scope = makeScope({ record: { module: "alerts", id: "a-1" } });
    $scope.messages = [triageAtRest(["get_record", "emit_card"])];
    $scope.viewState = "idle";
    let sent = null;
    $scope.canBuildFromTriage = () => true;
    const appended = [];
    const origPush = $scope.messages.push.bind($scope.messages);
    $scope.messages.push = (m) => { appended.push(m); return origPush(m); };
    $scope.buildPlaybookFromTriage();
    sent = appended.map((m) => m.text || m.content || "").join("\n");
    expect(sent).toContain("not connector operations");
    expect(sent).toContain("Produce the playbook YAML now");
    expect(sent).not.toContain("emit_card");
    expect(sent).not.toContain("build the playbook around these");
  });
});
