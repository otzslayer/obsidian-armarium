/**
 * 작업이 끝날 때까지 setBusy(true)로 표시해 두고, 끝나면 성공하든 던지든 setBusy(false)로 푼다. 버튼을 막는
 * 플래그를 다루는 컴포넌트가 이 함수로 같은 try/finally를 되풀이하지 않는다.
 */
export async function whileBusy<T>(setBusy: (busy: boolean) => void, run: () => Promise<T>): Promise<T> {
	setBusy(true);
	try {
		return await run();
	} finally {
		setBusy(false);
	}
}
