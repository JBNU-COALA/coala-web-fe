import { Icon } from '@/components/ui/Icon'

const programs = [
  { name: '화이트햇 스쿨', subtitle: 'WhiteHat School', logo: '/education-programs/whitehat-school.png', href: 'https://whsedu.kr/' },
  { name: 'BoB', subtitle: 'Best of the Best', logo: '/education-programs/bob.png', href: 'https://bobedu.kr/' },
  { name: 'SK쉴더스 루키즈', subtitle: 'SK shieldus Rookies', logo: '/alumni/sk-shieldus.png', href: 'https://sslc.kr/' },
]

export function SecurityPrograms() {
  return <section className="ctf-security-programs" aria-label="보안 교육 프로그램">
    <header><h2>보안 교육 프로그램</h2><p>다음 배움으로 이어지는 교육 프로그램을 살펴보세요.</p></header>
    <div className="ctf-program-grid">{programs.map((program) => <a key={program.href} href={program.href} target="_blank" rel="noopener noreferrer">
      <div className="ctf-program-logo"><img src={program.logo} alt="" loading="lazy" /></div>
      <div><strong>{program.name}</strong><span>{program.subtitle}</span></div>
      <Icon name="chevron-right" size={15} /><span className="sr-only">공식 사이트 (새 탭)</span>
    </a>)}</div>
  </section>
}
