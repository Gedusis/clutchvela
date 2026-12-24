import {readFileSync} from 'node:fs';
import {cleanup,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it} from 'vitest';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {Footer} from '@/components/sections/Footer';
afterEach(cleanup);
it('uses the shared current brand glyphs and retains footer destinations',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter><Footer/></MemoryRouter></LocaleProvider>);
 expect([...container.querySelectorAll('[data-social]')].map(node=>node.getAttribute('data-social'))).toEqual(['instagram','tiktok','discord','email','x','youtube']);
 expect(screen.getByRole('button',{name:/X \(Twitter\)/})).toBeDisabled();
 expect(container.querySelectorAll('button[data-social]:disabled')).toHaveLength(4);
 expect(container.querySelector('a[href^="/coming-soon/"]')).toBeNull();
 expect(screen.getByRole('link',{name:'Discord'})).toHaveAttribute('href','https://discord.gg/N4J4NG8EW');
 const sprite=new DOMParser().parseFromString(readFileSync('public/social-icons.svg','utf8'),'image/svg+xml');
 for(const node of container.querySelectorAll('[data-social]')){
  const glyphs=node.querySelectorAll('use');expect(glyphs).toHaveLength(2);
  for(const glyph of glyphs){const id=glyph.getAttribute('href')!.split('#')[1];expect(sprite.getElementById(id)).not.toBeNull();}
  for(const svg of node.querySelectorAll('svg'))expect(svg).toHaveAttribute('aria-hidden','true');
 }
});
it('resolves every landing footer glyph from the same sprite',()=>{
 const landing=new DOMParser().parseFromString(readFileSync('dist/index.html','utf8'),'text/html');
 const sprite=new DOMParser().parseFromString(readFileSync('public/social-icons.svg','utf8'),'image/svg+xml');
 expect(landing.querySelector('.footerSocials [data-social="email"]')?.getAttribute('href')).toBe('/contact');
 const icons=landing.querySelectorAll('.footerSocials [data-social]');expect(icons).toHaveLength(6);
 for(const icon of icons)expect(icon.hasAttribute('hidden')).toBe(false);
 for(const node of icons)for(const glyph of node.querySelectorAll('use'))expect(sprite.getElementById(glyph.getAttribute('href')!.split('#')[1])).not.toBeNull();
 expect(landing.querySelector('.footerSocials [data-social="x"] use')?.getAttribute('href')).toBe('/social-icons.svg#x');
});

it('uses the same multicolor mail glyph for hover and focus on both footers',()=>{
 const {container}=render(<LocaleProvider><MemoryRouter><Footer/></MemoryRouter></LocaleProvider>);
 const parser=new DOMParser();
 const landing=parser.parseFromString(readFileSync('dist/index.html','utf8'),'text/html');
 const sprite=parser.parseFromString(readFileSync('public/social-icons.svg','utf8'),'image/svg+xml');
 for(const page of [container,landing]){
  const link=page.querySelector('[data-social="email"]');
  expect(link?.getAttribute('href')).toBe('/contact');
  expect(link?.querySelector('.cv-social-mono use')?.getAttribute('href')).toBe('/social-icons.svg#email');
  expect(link?.querySelector('.cv-social-color use')?.getAttribute('href')).toBe('/social-icons.svg#email-color');
 }
 const fills=Array.from(sprite.querySelectorAll('#email-color path'),path=>path.getAttribute('fill'));
 expect(fills).toEqual(expect.arrayContaining(['#4285F4','#34A853','#FBBC04','#EA4335']));
});
