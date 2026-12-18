import {
	canApplyReadingAction,
	hasReadingDates,
	type ReadingAction,
	type ReadingRecord,
	type ReadingStatus,
} from "../core/armarium";
import { READING_ACTION_LABELS } from "./status-labels";

/** 독서 상태마다 상세 패널이 강조하는 다음 명령. 다 읽음과 중단은 다시 읽기를 자주 하지 않아 강조하지 않는다. */
const PRIMARY_ACTION: Record<ReadingStatus, ReadingAction | undefined> = {
	"want-to-read": "start-reading",
	purchased: "start-reading",
	reading: "finish",
	finished: undefined,
	abandoned: undefined,
};

/** 강조할 명령과 그 밖에 쓸 수 있는 명령. 강조할 명령이 없으면 primary를 두지 않는다. */
export interface ReadingActions {
	primary?: ReadingAction;
	others: ReadingAction[];
}

/** 지금 독서 상태에서 쓸 수 있는 명령을 강조할 명령 하나와 나머지로 나눈다. 나머지는 버튼 순서를 따른다. */
export function readingActionsOf(status: ReadingStatus): ReadingActions {
	const primary = PRIMARY_ACTION[status];
	const others = (Object.keys(READING_ACTION_LABELS) as ReadingAction[]).filter(
		(action) => action !== primary && canApplyReadingAction(status, action),
	);
	return primary ? { primary, others } : { others };
}

/** 독서 상태 옆에 붙일 지금 회차와 접어 둘 지난 회차. 날짜가 하나도 없는 지금 회차는 두지 않는다. */
export interface SplitReadings {
	current?: ReadingRecord;
	past: ReadingRecord[];
}

/** 독서 기록을 지금 회차와 지난 회차로 나눈다. 핵심 모듈이 지난 회차 다음에 지금 회차를 놓는다. */
export function splitReadings(readings: ReadingRecord[], status: ReadingStatus): SplitReadings {
	if (!hasReadingDates(status) || readings.length === 0) return { past: readings };
	const past = readings.slice(0, -1);
	const current = readings[readings.length - 1];
	return current.startDate || current.endDate ? { current, past } : { past };
}
