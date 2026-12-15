/**
 * 기본 카테고리 목록. YES24 국내도서 분류의 두 번째 단계 가운데 상품 응답의 goodsSortNm에 실제로 나오는 이름이다
 * (ADR-0002, docs/research/2026-12-15-yes24-open-api.md). 국내도서가 받는 값과 같아야 미분류 책이 생기지 않는다.
 */
export const DEFAULT_CATEGORIES: readonly string[] = [
	"가정 살림",
	"건강 취미",
	"경제 경영",
	"국어 외국어 사전",
	"대학교재",
	"만화/라이트노벨",
	"사회 정치",
	"소설/시/희곡",
	"수험서 자격증",
	"어린이",
	"에세이",
	"역사",
	"예술",
	"유아",
	"인문",
	"인물",
	"자기계발",
	"자연과학",
	"잡지",
	"전집",
	"종교",
	"청소년",
	"초등학습서",
	"중고등학습서",
	"여행",
	"IT 모바일",
];

/** 카테고리 목록의 앞뒤 공백을 떼고 빈 이름과 중복을 버린다. 남는 이름이 없으면 기본 목록을 쓴다. */
export function categoryList(names: readonly string[]): string[] {
	const categories = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
	return categories.length > 0 ? categories : [...DEFAULT_CATEGORIES];
}
