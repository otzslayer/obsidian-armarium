/** 던져진 값에서 사용자에게 보여 줄 메시지를 꺼낸다. Error가 아닌 값도 던질 수 있어 글자로 바꾼다. */
export function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
