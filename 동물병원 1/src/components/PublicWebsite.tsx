import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Menu, Phone, X } from 'lucide-react';
import type { PublicPage } from '../types/center';
import { getPublicPagePath, INTERNAL_LOGIN_PATH } from '../utils/routes';
import { SafeImage } from './SafeImage';

interface PublicWebsiteProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onOpenInternal: () => void;
}

const IMAGES = {
  hero: '/src/assets/images/hero_live_animal_center_1797592850990.jpg',
  protection: '/src/assets/images/service_animal_protection_1797592853588.jpg',
  hospital: '/src/assets/images/service_animal_hospital_1797592852707.jpg',
  funeral: '/src/assets/images/service_pet_funeral_1797592850605.jpg',
  team: '/src/assets/images/center_care_team_1797592850027.jpg',
};

const NAV_ITEMS: { key: PublicPage; label: string }[] = [
  { key: 'home', label: '홈' },
  { key: 'protection', label: '동물보호' },
  { key: 'hospital', label: '리브 동물병원' },
  { key: 'funeral', label: '장례서비스' },
  { key: 'about', label: '센터안내' },
];

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  activePage,
  onNavigate,
  onOpenInternal,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Consultation form state on About page
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryTopic, setInquiryTopic] = useState('동물보호·입양');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryError, setInquiryError] = useState('');
  const [inquirySubmitted, setInquirySubmitted] = useState(false);

  const navigate = (page: PublicPage) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, page: PublicPage) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(page);
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryError('');
    if (!inquiryName.trim()) {
      setInquiryError('성함을 입력해 주세요.');
      return;
    }
    if (!/^[0-9\-+\s]{8,20}$/.test(inquiryPhone.trim())) {
      setInquiryError('연락 가능한 전화번호를 정확히 입력해 주세요.');
      return;
    }
    if (!inquiryMessage.trim() || inquiryMessage.trim().length < 5) {
      setInquiryError('문의 내용을 5자 이상 입력해 주세요.');
      return;
    }
    setInquirySubmitted(true);
    setInquiryName('');
    setInquiryPhone('');
    setInquiryMessage('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF8] text-[#16211B]">
      {/* Top Bar Contract: 3 zones (wordmark — 5 nav links — 1 CTA) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DDE4DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href={getPublicPagePath('home')}
            onClick={(e) => handleLinkClick(e, 'home')}
            className="text-lg font-bold tracking-tight text-[#16211B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1E5C45]"
          >
            리브 동물센터
          </a>

          <nav
            aria-label="주요 메뉴"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#526058]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.key;
              return (
                <a
                  key={item.key}
                  href={getPublicPagePath(item.key)}
                  onClick={(e) => handleLinkClick(e, item.key)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors duration-150 border-b-2 ${
                    isActive
                      ? 'text-[#1E5C45] border-[#1E5C45] font-semibold'
                      : 'text-[#526058] border-transparent hover:text-[#16211B]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('about')}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 bg-[#1E5C45] text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-[#164634] transition-colors whitespace-nowrap shrink-0"
            >
              방문·상담 문의
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#DDE4DF] text-[#16211B] hover:bg-[#EFF3F0]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#DDE4DF] px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.key}
                href={getPublicPagePath(item.key)}
                onClick={(e) => handleLinkClick(e, item.key)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activePage === item.key
                    ? 'bg-[#E6F0EC] text-[#1E5C45] font-semibold'
                    : 'text-[#16211B] hover:bg-[#EFF3F0]'
                }`}
              >
                {item.label}
              </a>
            ))}
            <a
              href={getPublicPagePath('about')}
              onClick={(e) => handleLinkClick(e, 'about')}
              className="block w-full mt-2 px-3 py-2.5 rounded-lg bg-[#1E5C45] text-white text-sm font-medium text-center"
            >
              방문·상담 문의
            </a>
          </div>
        )}
      </header>

      <main className="flex-1">
        {activePage === 'home' && (
          <>
            {/* Hero Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between py-2">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-[#526058] mb-4">
                      주식회사 리브 동물센터 · 종합 반려생명 케어
                    </p>
                    <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#16211B] leading-[1.22] [text-wrap:balance] mb-5">
                      보호와 치료, 마지막 배웅까지 함께하는 리브 동물센터
                    </h1>
                    <p className="text-base text-[#526058] leading-relaxed mb-8 max-w-xl">
                      리브 동물센터는 도움이 필요한 아이들을 안전하게 돌보는 동물보호 공간,
                      전문 수의 의료진이 상주하는 리브 동물병원, 그리고 존엄한 이별을 돕는
                      장례서비스를 한 곳에서 책임감 있게 운영하고 있습니다.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => navigate('protection')}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] transition-colors whitespace-nowrap"
                    >
                      운영 서비스 살펴보기
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('hospital')}
                      className="inline-flex items-center px-5 py-3 bg-white border border-[#DDE4DF] text-[#16211B] text-sm font-medium rounded-lg hover:bg-[#EFF3F0] transition-colors whitespace-nowrap"
                    >
                      리브 동물병원 안내
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#DDE4DF] bg-[#EFF3F0]">
                    <SafeImage
                      src={IMAGES.hero}
                      alt="리브 동물센터 로비에서 수의사와 보호견이 함께 있는 모습"
                      fallbackTitle="리브 동물센터 전경"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Full-width 3-part operational overview strip below hero split */}
              <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#DDE4DF] pt-10">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#526058]">01 · 동물보호</div>
                  <div className="text-lg font-bold text-[#16211B]">구조 및 안전 보호</div>
                  <p className="text-sm text-[#526058] leading-relaxed">
                    위기 동물의 구조, 기초 검진, 정서 안정 케어와 책임 입양 연계를 진행합니다.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#526058]">02 · 리브 동물병원</div>
                  <div className="text-lg font-bold text-[#16211B]">전담 수의 진료</div>
                  <p className="text-sm text-[#526058] leading-relaxed">
                    보호 동물과 일반 반려동물을 위한 내과·외과 진료 및 집중 회복 케어를 제공합니다.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#526058]">03 · 장례서비스</div>
                  <div className="text-lg font-bold text-[#16211B]">단독 추모 및 안치</div>
                  <p className="text-sm text-[#526058] leading-relaxed">
                    별도의 프라이빗 추모실에서 개별 화장, 수목장 및 봉안당 안치까지 정중히 모십니다.
                  </p>
                </div>
              </div>
            </section>

            {/* Asymmetric Service Showcase */}
            <section className="bg-white border-y border-[#DDE4DF] py-16 lg:py-20">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="max-w-2xl mb-12">
                  <p className="text-sm font-medium text-[#1E5C45] mb-2">주요 운영 사업</p>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#16211B] [text-wrap:balance]">
                    생애 전 주기를 아우르는 세 가지 전문 서비스
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Featured Wide Card */}
                  <article className="lg:col-span-7 bg-[#F8FAF8] border border-[#DDE4DF] rounded-2xl overflow-hidden flex flex-col">
                    <div className="aspect-[16/10] bg-[#EFF3F0] overflow-hidden">
                      <SafeImage
                        src={IMAGES.protection}
                        alt="쾌적한 리브 동물보호소에서 쉬고 있는 강아지와 고양이"
                        fallbackTitle="동물보호 센터"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs text-[#526058] mb-2">
                          01. 동물보호 · 구조 및 입양 지원
                        </div>
                        <h3 className="text-xl font-bold text-[#16211B] mb-3">
                          따뜻한 일상을 되찾아주는 동물보호 센터
                        </h3>
                        <p className="text-sm text-[#526058] leading-relaxed mb-6">
                          자연 채광과 쾌적한 공조 시스템을 갖춘 개별 생활 공간에서 모든 보호 동물의
                          건강 상태, 성향, 식이를 매일 기록하며 새로운 가족을 만날 준비를 돕습니다.
                        </p>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => navigate('protection')}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E5C45] hover:text-[#164634]"
                        >
                          동물보호 안내 페이지 보기
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>

                  {/* Stacked Two Cards on Right */}
                  <div className="lg:col-span-5 flex flex-col gap-6">
                    <article className="flex-1 bg-[#F8FAF8] border border-[#DDE4DF] rounded-2xl overflow-hidden flex flex-col">
                      <div className="aspect-[16/9] bg-[#EFF3F0] overflow-hidden">
                        <SafeImage
                          src={IMAGES.hospital}
                          alt="리브 동물병원 진료실에서 강아지를 진찰하는 수의사"
                          fallbackTitle="리브 동물병원"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-xs text-[#526058] mb-1.5">
                            02. 리브 동물병원 · 전문 수의 클리닉
                          </div>
                          <h3 className="text-lg font-bold text-[#16211B] mb-2">
                            정밀 진단과 빠른 회복을 위한 의료 케어
                          </h3>
                          <p className="text-sm text-[#526058] leading-relaxed mb-4">
                            내원 환자의 증상과 병력을 체계적으로 기록하고 맞춤 치료를 진행합니다.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('hospital')}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E5C45] hover:text-[#164634]"
                        >
                          리브 동물병원 보기
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </article>

                    <article className="flex-1 bg-[#F8FAF8] border border-[#DDE4DF] rounded-2xl overflow-hidden flex flex-col">
                      <div className="aspect-[16/9] bg-[#EFF3F0] overflow-hidden">
                        <SafeImage
                          src={IMAGES.funeral}
                          alt="고요하고 정갈한 리브 동물센터 반려동물 장례 추모실"
                          fallbackTitle="장례서비스"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-xs text-[#526058] mb-1.5">
                            03. 장례서비스 · 단독 추모 및 안치
                          </div>
                          <h3 className="text-lg font-bold text-[#16211B] mb-2">
                            존엄하고 따뜻한 마지막 배웅
                          </h3>
                          <p className="text-sm text-[#526058] leading-relaxed mb-4">
                            보호자만의 독립된 추모 예식부터 봉안·수목장까지 정성을 다해 진행합니다.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('funeral')}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E5C45] hover:text-[#164634]"
                        >
                          장례서비스 보기
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  </div>
                </div>
              </div>
            </section>

            {/* Team & Trust Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-6">
                  <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#DDE4DF] bg-[#EFF3F0]">
                    <SafeImage
                      src={IMAGES.team}
                      alt="리브 동물센터 직원들이 보호 동물을 정성껏 돌보는 모습"
                      fallbackTitle="리브 동물센터 케어팀"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-sm font-medium text-[#1E5C45] mb-2">센터 운영 원칙</p>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#16211B] [text-wrap:balance] mb-4">
                    투명한 기록과 전문 인력이 만드는 신뢰
                  </h2>
                  <p className="text-base text-[#526058] leading-relaxed mb-6">
                    주식회사 리브 동물센터는 모든 입소 동물, 진료 환자, 근무 일지 및 장례 절차를
                    체계적인 내부 관리 시스템으로 기록하여 공백 없는 24시간 돌봄을 실현합니다.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#DDE4DF]">
                    <div>
                      <div className="text-sm font-semibold text-[#16211B]">매일 기록되는 돌봄</div>
                      <p className="text-xs text-[#526058] mt-1 leading-relaxed">
                        담당 직원의 근무일지와 특이사항 인수인계로 세심한 관리 유지
                      </p>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#16211B]">원스톱 의료·장례 연계</div>
                      <p className="text-xs text-[#526058] mt-1 leading-relaxed">
                        보호·치료·추모가 단절 없이 이어지는 통합 운영 체계
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {activePage === 'protection' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch mb-14">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-[#1E5C45] mb-2">01 · 동물보호 사업부</p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#16211B] [text-wrap:balance] mb-4">
                  안전한 보호와 새로운 가족을 잇는 동물보호 센터
                </h1>
                <p className="text-base text-[#526058] leading-relaxed mb-6">
                  리브 동물센터의 동물보호 구역은 스트레스 최소화를 최우선으로 설계되었습니다.
                  입소한 모든 동물은 리브 동물병원의 초기 건강검진을 거친 뒤 개별 특성에 맞는
                  안정 공간에서 생활합니다.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('about')}
                    className="px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] transition-colors"
                  >
                    입양·보호 상담 문의
                  </button>
                </div>
              </div>
              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#DDE4DF]">
                  <SafeImage
                    src={IMAGES.protection}
                    alt="동물보호 라운지에서 쉬고 있는 보호동물"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#DDE4DF] pt-10">
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <div className="text-xs font-medium text-[#526058] mb-2">단계 01</div>
                <h2 className="text-lg font-bold text-[#16211B] mb-2">입소 등록 및 기초 검진</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  이름, 품종, 성별, 나이 및 건강 이력을 정확히 등록하고 전염병 스크리닝과
                  예방접종을 진행합니다.
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <div className="text-xs font-medium text-[#526058] mb-2">단계 02</div>
                <h2 className="text-lg font-bold text-[#16211B] mb-2">맞춤 돌봄 및 사회화</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  전담 직원이 매일 식이, 산책, 배변 및 컨디션을 점검하며 정서적 안정을
                  회복할 수 있도록 돕습니다.
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <div className="text-xs font-medium text-[#526058] mb-2">단계 03</div>
                <h2 className="text-lg font-bold text-[#16211B] mb-2">책임 입양 및 사후 관리</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  충분한 입양 전 상담과 교감 시간을 거쳐 평생 가족을 연결하고, 입양 후에도
                  리브 동물병원과 연계 지원합니다.
                </p>
              </div>
            </div>
          </section>
        )}

        {activePage === 'hospital' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch mb-14">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-[#1E5C45] mb-2">02 · 리브 동물병원</p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#16211B] [text-wrap:balance] mb-4">
                  정확한 진단과 세심한 진료를 약속하는 리브 동물병원
                </h1>
                <p className="text-base text-[#526058] leading-relaxed mb-6">
                  리브 동물병원은 센터 보호 동물의 상시 건강 관리는 물론, 지역 반려가족을 위한
                  일반 외래 진료와 집중 입원 케어를 함께 운영합니다.
                </p>
                <div className="bg-white border border-[#DDE4DF] rounded-xl p-4 text-sm text-[#526058] space-y-1 tabular-nums">
                  <div className="font-semibold text-[#16211B]">진료 시간 안내</div>
                  <div>평일 · 토요일: 09:30 - 19:30 (점심시간 13:00 - 14:00)</div>
                  <div>일요일 · 공휴일: 예약 및 응급 처치 운영</div>
                </div>
              </div>
              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#DDE4DF]">
                  <SafeImage
                    src={IMAGES.hospital}
                    alt="리브 동물병원 진료실에서 강아지를 청진하는 수의사"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 border-t border-[#DDE4DF] pt-10">
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <h2 className="text-base font-bold text-[#16211B] mb-2">내과·만성질환 클리닉</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  호흡기, 소화기, 피부 및 노령성 질환에 대한 혈액·영상 기반 맞춤 치료를 제공합니다.
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <h2 className="text-base font-bold text-[#16211B] mb-2">외과 및 정형 진료</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  안전한 마취 모니터링 시스템을 바탕으로 연부조직 및 외상 수술을 집도합니다.
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <h2 className="text-base font-bold text-[#16211B] mb-2">환자 경과 모니터링</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  내원 사유와 통증 부위, 회복 경과를 전담 팀이 실시간 공유하며 관리합니다.
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <h2 className="text-base font-bold text-[#16211B] mb-2">예방의학 및 건강검진</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  생애 주기별 필수 백신 접종과 정기 건강검진 프로그램을 운영합니다.
                </p>
              </div>
            </div>
          </section>
        )}

        {activePage === 'funeral' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch mb-14">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-[#1E5C45] mb-2">03 · 반려동물 장례서비스</p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#16211B] [text-wrap:balance] mb-4">
                  평온하고 존엄한 마지막 인사를 위한 추모 공간
                </h1>
                <p className="text-base text-[#526058] leading-relaxed mb-6">
                  오랜 시간 함께한 가족과의 이별이 외롭거나 서두르지 않도록, 리브 동물센터는
                  100% 예약제 단독 추모실과 전문 장례지도사 동행 서비스를 제공합니다.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('about')}
                    className="px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] transition-colors"
                  >
                    장례 절차 및 예약 상담
                  </button>
                </div>
              </div>
              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#DDE4DF]">
                  <SafeImage
                    src={IMAGES.funeral}
                    alt="반려동물 장례서비스 전용 추모실"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 border-t border-[#DDE4DF] pt-10">
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <div className="text-xs font-medium text-[#526058] mb-2">절차 01</div>
                <h2 className="text-base font-bold text-[#16211B] mb-2">장례 접수 및 운구</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  24시간 전화 접수 및 요청 시 전용 차량을 통한 정중한 픽업 운구 지원
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <div className="text-xs font-medium text-[#526058] mb-2">절차 02</div>
                <h2 className="text-base font-bold text-[#16211B] mb-2">염습 및 단독 추모예식</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  전용 수의 착용, 생화 헌화 및 가족만의 조용한 마지막 작별 인사 시간 제공
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <div className="text-xs font-medium text-[#526058] mb-2">절차 03</div>
                <h2 className="text-base font-bold text-[#16211B] mb-2">투명한 개별 화장</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  보호자 참관 아래 타 동물과 혼용 없는 1:1 단독 화장 및 분골 진행
                </p>
              </div>
              <div className="bg-white border border-[#DDE4DF] rounded-xl p-6">
                <div className="text-xs font-medium text-[#526058] mb-2">절차 04</div>
                <h2 className="text-base font-bold text-[#16211B] mb-2">유골 인도 · 봉안·수목장</h2>
                <p className="text-sm text-[#526058] leading-relaxed">
                  기본장례 인도, 실내 봉안당 안치 또는 자연친화 수목장 중 선택 가능
                </p>
              </div>
            </div>
          </section>
        )}

        {activePage === 'about' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <p className="text-sm font-medium text-[#1E5C45] mb-2">센터 소개 및 기업 정보</p>
                  <h1 className="text-3xl font-bold tracking-tight text-[#16211B] mb-4">
                    주식회사 리브 동물센터
                  </h1>
                  <p className="text-sm sm:text-base text-[#526058] leading-relaxed">
                    리브 동물센터는 반려동물과 유기동물이 건강하고 존엄한 삶을 누릴 수 있도록
                    보호소, 동물병원, 장례시설을 통합 운영하는 반려동물 종합 케어 기관입니다.
                  </p>
                </div>

                <div className="bg-white border border-[#DDE4DF] rounded-xl p-6 space-y-3 text-sm">
                  <div className="flex justify-between py-2 border-b border-[#DDE4DF]">
                    <span className="text-[#526058]">회사명</span>
                    <span className="font-semibold text-[#16211B]">주식회사 리브 동물센터</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#DDE4DF]">
                    <span className="text-[#526058]">대표</span>
                    <span className="font-semibold text-[#16211B]">안진우</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#DDE4DF]">
                    <span className="text-[#526058]">부대표</span>
                    <span className="font-semibold text-[#16211B]">배서윤</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#DDE4DF]">
                    <span className="text-[#526058]">운영 분야</span>
                    <span className="font-medium text-[#16211B]">
                      동물보호 · 리브 동물병원 · 장례서비스
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-[#526058]">대표 상담전화</span>
                    <span className="inline-flex items-center gap-1.5 font-mono-num font-semibold text-[#16211B]">
                      <Phone className="w-3.5 h-3.5 text-[#1E5C45]" aria-hidden="true" />
                      02-6400-8275
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="bg-white border border-[#DDE4DF] rounded-2xl p-6 sm:p-8">
                  <h2 className="text-xl font-bold text-[#16211B] mb-2">방문 및 상담 문의</h2>
                  <p className="text-sm text-[#526058] mb-6">
                    입양 상담, 병원 진료 예약, 장례 절차 안내가 필요하신 경우 아래 양식을 남겨주세요.
                  </p>

                  {inquirySubmitted ? (
                    <div className="bg-[#E6F0EC] border border-[#1E5C45]/25 rounded-xl p-6 text-center space-y-3">
                      <CheckCircle2 className="w-10 h-10 text-[#1E5C45] mx-auto" />
                      <h3 className="text-lg font-bold text-[#16211B]">
                        상담 문의가 정상 접수되었습니다
                      </h3>
                      <p className="text-sm text-[#526058]">
                        담당자가 확인 후 남겨주신 연락처로 신속히 안내드리겠습니다.
                      </p>
                      <button
                        type="button"
                        onClick={() => setInquirySubmitted(false)}
                        className="px-4 py-2 bg-[#1E5C45] text-white text-sm font-medium rounded-lg hover:bg-[#164634]"
                      >
                        추가 문의 작성
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleInquirySubmit} className="space-y-4">
                      {inquiryError && (
                        <div
                          role="alert"
                          className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
                        >
                          {inquiryError}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="inquiry-name"
                            className="block text-sm font-medium text-[#16211B] mb-1.5"
                          >
                            신청인 성함
                          </label>
                          <input
                            id="inquiry-name"
                            type="text"
                            value={inquiryName}
                            onChange={(e) => setInquiryName(e.target.value)}
                            placeholder="홍길동"
                            className="w-full px-3.5 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="inquiry-phone"
                            className="block text-sm font-medium text-[#16211B] mb-1.5"
                          >
                            연락처
                          </label>
                          <input
                            id="inquiry-phone"
                            type="tel"
                            value={inquiryPhone}
                            onChange={(e) => setInquiryPhone(e.target.value)}
                            placeholder="010-1234-5678"
                            className="w-full px-3.5 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm font-mono-num focus:outline-none focus:border-[#1E5C45]"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="inquiry-topic"
                          className="block text-sm font-medium text-[#16211B] mb-1.5"
                        >
                          문의 분야
                        </label>
                        <select
                          id="inquiry-topic"
                          value={inquiryTopic}
                          onChange={(e) => setInquiryTopic(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                        >
                          <option value="동물보호·입양">동물보호 · 입양 상담</option>
                          <option value="리브 동물병원">리브 동물병원 진료 예약</option>
                          <option value="장례서비스">장례서비스 · 추모 예식</option>
                          <option value="기타">기타 운영 문의</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="inquiry-message"
                          className="block text-sm font-medium text-[#16211B] mb-1.5"
                        >
                          상세 문의 내용
                        </label>
                        <textarea
                          id="inquiry-message"
                          rows={4}
                          value={inquiryMessage}
                          onChange={(e) => setInquiryMessage(e.target.value)}
                          placeholder="방문 희망 일시나 궁금하신 사항을 자유롭게 작성해 주세요."
                          className="w-full px-3.5 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-6 py-3 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] transition-colors"
                      >
                        상담 문의 접수하기
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Quiet Footer with exact company info & bottom "내부용" link */}
      <footer className="bg-white border-t border-[#DDE4DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-[#DDE4DF]">
            <div className="space-y-2">
              <div className="text-base font-bold text-[#16211B]">리브 동물센터</div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#526058]">
                <span>회사명: 주식회사 리브 동물센터</span>
                <span aria-hidden="true">·</span>
                <span>대표: 안진우</span>
                <span aria-hidden="true">·</span>
                <span>부대표: 배서윤</span>
              </div>
              <div className="text-xs text-[#526058]">
                운영 사업: 동물보호 · 리브 동물병원 · 반려동물 장례서비스
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm text-[#526058]">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.key}
                  href={getPublicPagePath(item.key)}
                  onClick={(e) => handleLinkClick(e, item.key)}
                  className="hover:text-[#16211B] transition-colors whitespace-nowrap"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#526058]">
            <div>© 2026 주식회사 리브 동물센터. All rights reserved.</div>
            <a
              href={INTERNAL_LOGIN_PATH}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenInternal();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#DDE4DF] text-[#526058] hover:text-[#16211B] hover:bg-[#EFF3F0] transition-colors font-medium whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              내부용
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
