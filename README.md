# 빌려드립니다

개인 간 물건 대여 마켓플레이스. Next.js + Supabase (인증, DB, 사진 저장, 실시간 채팅).

## 기능
- 이메일 회원가입/로그인 (비밀번호는 Supabase가 암호화해서 저장해요)
- 물건 등록 (사진 업로드 또는 아이콘), 카테고리·검색
- 대여 요청 → 빌려주는 사람이 수락/거절 → 반납 확인
- 금액(대여료, 수수료 10%, 보증금)은 서버에서 다시 계산해서 조작할 수 없어요
- 1:1 실시간 채팅
- 리뷰: 반납이 끝난 대여 1건당 1개만 쓸 수 있어요
- 마이페이지: 빌린 물건, 받은 요청, 내 물건, 이번 달 정산

## 1. Supabase 설정 (5분)
1. https://supabase.com 에서 가입한 뒤 **New project**를 만들어요 (Region: **Northeast Asia (Seoul)**).
2. 왼쪽 메뉴 **SQL Editor**에 `supabase/schema.sql` 내용을 통째로 붙여넣고 **Run**을 눌러요.
3. **Authentication > URL Configuration**에서
   - Site URL: 배포 주소 (예: `https://billyeo.vercel.app`)
   - Redirect URLs: `http://localhost:3000/**`, `https://배포주소/**`
4. **Project Settings > API Keys**에서 Project URL과 Publishable key를 복사해요.

## 2. 로컬 실행
```bash
cp .env.example .env.local   # 복사한 값 붙여넣기
npm install
npm run dev                  # http://localhost:3000
```

## 3. 배포 (Vercel)
1. 이 폴더를 GitHub 저장소에 올려요.
2. https://vercel.com 에서 **Add New > Project**를 누르고 그 저장소를 선택해요.
3. Environment Variables에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 넣고 **Deploy**를 눌러요.
4. 배포 주소를 Supabase의 Site URL에 넣어요 (1-3단계).

## 정식 오픈 전 체크리스트
- [ ] **사업자등록 + 통신판매업 신고**: 수수료를 받는 중개 플랫폼이면 필요해요.
- [ ] **이용약관/개인정보처리방침 확정**: `/terms`, `/privacy`는 초안이라 운영자 정보를 채우고 검토를 받아야 해요.
- [ ] **결제 연동**: 지금은 결제 없이 요청과 수락만 있어요. 사업자등록 뒤 토스페이먼츠 등 PG에 가입하고 에스크로 방식으로 붙이면 돼요.
- [ ] **이메일 발송**: Supabase 기본 메일은 시간당 발송 수가 제한돼요. Resend 같은 SMTP를 Authentication > SMTP에 연결해요.
- [ ] **신고/차단 기능, 관리자 페이지**: 사용자가 늘면 필요해요.
- [ ] **도메인 연결**: Vercel > Settings > Domains에서 할 수 있어요.
