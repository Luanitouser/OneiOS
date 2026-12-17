import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

// StageScriptTest durations from OneiOS Actions job 154218128303.
// Longest cases assigned first to the lightest shard. The values describe
// existing contention, not predicted wall time on the sharded runners.
const shards = [
  [ // 493s summed case time on original runner
    "interruptedUpdateRetainsItsIdentityAndDataThroughRepeatedRetries",
    "anOldStageMovedAsideOnItsFirstVerbKeepsTheRootScript",
    "aHideableImagesLaunchWritesItsGoogleServicesChoice",
    "aSetThatIsNotTheImagesIsRefused",
    "googleServicesCannotBeHiddenOnACnImage",
    "galaxyZFold8TakesTheFoldSets",
    "galaxyZFlip8TakesTheSUltraSets",
    "galaxyZFlip5TakesTheSUltraSets",
    "recoverRunsOnlyThePreparedGuestProps",
    "foreignWorldWritableStageIsMovedAsideNeverDeleted",
    "galaxyA56RejectsWrongInstalldOnAndroid16",
  ],
  [ // 490s summed case time on original runner
    "recoverAfterAPixelSessionSaysWhatItRestored",
    "keepFilesRecordsOnlyIdenticalStageFilesAndFinishStillChecksThem",
    "bringRefusalsChangeNothing",
    "bringStatusTellsWhatBecameOfEachCopyAndWhatIsNewer",
    "purgeDeletesOnlyThatOldStage",
    "aBusyOldStageIsNotRenamedAndOnlyTheOldCopyVerbsGoOn",
    "bringSkipsWhatIsNotAnInstalledUserApp",
    "aRetiredFindX9UInStageKeepsItsDataForThe1105BuildOnly",
    "galaxyZFlip7TakesTheSUltraSets",
    "appDataIsolationIsNotABridge",
    "galaxyA56TakesTheSUltraSets",
  ],
  [ // 491s summed case time on original runner
    "anOldStageIsRenamedAndPreparesAgainWithItsData",
    "restoreRefusesEveryUnsafeCaseAndChangesNothing",
    "colorOsLaunchesOnOneUi85",
    "fullLogsChoiceIsWrittenOnlyAfterLaunchChecks",
    "galaxyS24UltraTakesTheSUltraSets",
    "aLaunchWritesItsHeatCap",
    "bringAddNeedsARunningSessionAndACatalogApp",
    "restoreSwapsTheStageWithASetAsideCopy",
    "removeDeletesEverythingOursAndNothingElse",
    "oneVerbAtATime",
    "galaxyS26TakesTheSUltraSets",
  ],
  [ // 491s summed case time on original runner
    "nowPlayingChoiceIsScopedToPixel18",
    "launchRefusesWhatChangedAfterPreparing",
    "purgeRefusesEveryUnsafeCaseAndChangesNothing",
    "removeRefusesEveryUnsafeCaseAndChangesNothing",
    "galaxyA36TakesTheSUltraSets",
    "setupVerbsWaitForAStartingSession",
    "anOlderBuildsUnfinishedSessionIsStillRestored",
    "oldCopiesKeepTheirNameWhenTheNewOneIsTaken",
    "galaxyA56RejectsAndroid17ImageOnAndroid16",
    "anOlderStageIsStillOursForKeepAndRecover",
    "resetDataRefusesAndChangesNothing",
  ],
  [ // 490s summed case time on original runner
    "pixelImageWithItsSetOnTheFold",
    "oneUi95LaunchesOnOneUi85",
    "removeSystemRefusesEveryUnsafeCaseAndChangesNothing",
    "bringForgetRemovesTheCopyAndRecordsIt",
    "verboseBootChoiceIsWrittenOnlyAfterLaunchChecks",
    "galaxyS25TakesTheSUltraSets",
    "galaxyZFold8StagesTheOneUi95Payloads",
    "galaxyS26JapanTakesTheSUltraSets",
    "resetDataDeletesOnlyTheStagesData",
    "oldStagesAreListedWithTheirImageAndState",
    "keepAdoptsAColorOsStageAndMovesLeftoversToTheAttic",
  ],
  [ // 476s summed case time on original runner
    "keepRefusesAnotherImagesGuestData",
    "oneUi95LaunchesOnOneUi80",
    "bringCopiesTheChosenAppsIntoTheStageAndLeavesOneUiAlone",
    "evolutionXLaunchesOnOneUi85",
    "galaxyS26PlusExynosTakesTheSUltraSets",
    "galaxyS23TakesTheSUltraSets",
    "galaxyZFold7TakesTheFindN6Set",
    "galaxyS26ExynosTakesTheSUltraSets",
    "bringAddDuringASessionReadsOneUiThroughTheView",
    "toolAppOffAndOnTouchOnlyTheRunningToolsApp",
  ],
  [ // 483s summed case time on original runner
    "mediaChipChoiceIsScopedToOneUi95",
    "colorOsLaunchesOnOneUi80",
    "keepRefusesAnotherSystemsDataOnAStageOneOsDidNotPrepare",
    "bringCatalogWritesTheCatalogOrNothing",
    "shareFilesChoiceIsWrittenOnlyAfterLaunchChecks",
    "galaxyS25PlusTakesTheSUltraSet",
    "anOldAndANewStageTogetherAreRefused",
    "fullPreparationThenLaunchChecksPass",
    "removeSystemDeletesOnlyTheSystemSetUpNow",
    "refusalsChangeNothing",
  ],
  [ // 474s summed case time on original runner
    "switchingTheFoldBetweenColorOsAndPixelLeavesNoOtherSetsFiles",
    "evolutionXLaunchesOnOneUi80",
    "foldProfileGetsItsGridAndFoldSettings",
    "galaxyS23PlusTakesTheSUltraSets",
    "galaxyA57TakesTheSUltraSets",
    "bringCopiesSystemApksOfflineAndFromTheHostSnapshot",
    "debloatWritesTheListOrNothing",
    "galaxyS26PlusSnapdragonTakesTheSUltraSets",
    "launcherRunsOnlyThePinnedRootOwnedScript",
    "selfUpdateTakesOnlyTheAppsCheckedDownload",
    "keepRawMovesAWrongImageToTheAttic",
    "shippedScriptRefusesOneUi95OnS22UltraAndroid16",
    "purgeTakesOnlyOldStageNames",
    "anOldPathThatIsALinkIsNeverUsed",
    "evolutionXIsRefusedWithoutTheAospTesterFlag",
    "argumentsAreCheckedBeforeTheLauncherIsBuilt",
  ],
];

const className = "com.fahadali.oneos.core.root.StageScriptTest";
const expectedPin = "11537a4188cf31e5a857b30d5f8eaaa0f85d2e9b";
const expected = shards.flat();
assert.equal(new Set(expected).size, 91, "shard plan must have exactly 91 unique methods");
assert.equal(expected.length, 91, "duplicate in shard plan");

function equalCases(actual, wanted, message) {
  assert.deepEqual([...actual].sort(), [...wanted].sort(), message);
}

function methodsIn(source) {
  return [...source.matchAll(/^\s*@Test\s*\n\s*fun\s+(\w+)\s*\(/gm)].map((match) => match[1]);
}

function passedCases(xml) {
  // Gradle-generated JUnit XML for this class has plain Java method names,
  // one testcase element per JUnit case, and no parameter suffixes.
  const entries = [...xml.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)];
  assert.equal(entries.length, [...xml.matchAll(/<testcase\b/g)].length, "unparsed testcase");
  return entries.map((entry) => {
    assert(!/<(?:failure|error|skipped)\b/.test(entry[3] ?? ""), "a case failed or was skipped");
    const name = entry[1].match(/\bname="(\w+)"/)?.[1];
    const klass = entry[1].match(/\bclassname="([^"]+)"/)?.[1];
    assert(name && klass === className, "unexpected case name/class in Gradle XML");
    return name;
  });
}

function shard(indexArg) {
  assert(/^[0-7]$/.test(indexArg ?? ""), "invalid shard index");
  return shards[Number(indexArg)];
}

const [mode, arg, pathArg, extraArg] = process.argv.slice(2);
switch (mode) {
  case "plan":
    equalCases(methodsIn(readFileSync(arg, "utf8")), expected, "plan does not cover exact stage test source");
    console.log("Verified 91 unique methods across 8 duration-balanced shards.");
    break;
  case "filters":
    assert.equal(pathArg, expectedPin, "incorrect app revision before filtering");
    for (const name of shard(arg)) console.log(`${className}.${name}`);
    break;
  case "verify": {
    assert.equal(extraArg, expectedPin, "incorrect app revision before reading results");
    const cases = passedCases(readFileSync(pathArg, "utf8"));
    equalCases(cases, shard(arg), `shard ${arg}: missing, repeated or unexpected test`);
    writeFileSync(`verified-${arg}.json`, JSON.stringify({ pin: extraArg, cases }) + "\n");
    console.log(`Shard ${arg}: ${cases.length}/${cases.length} passed on ${extraArg}.`);
    break;
  }
  case "summarize": {
    const files = readdirSync(arg);
    equalCases(files, shards.map((_, i) => `verified-${i}.json`), "missing or unexpected shard result");
    const ran = [];
    for (const file of files) {
      const index = file.match(/^verified-([0-7])\.json$/)?.[1];
      const summary = JSON.parse(readFileSync(`${arg}/${file}`, "utf8"));
      assert.equal(summary.pin, expectedPin, `shard ${index}: app pin changed`);
      equalCases(summary.cases, shard(index), `shard ${index}: result differs from plan`);
      ran.push(...summary.cases);
    }
    equalCases(ran, expected, "aggregate stage coverage mismatch");
    console.log(`All ${ran.length} staging cases passed once across eight macOS shards on OneOS ${expectedPin}.`);
    break;
  }
  default: throw new Error("Expected plan, filters, verify, or summarize");
}
