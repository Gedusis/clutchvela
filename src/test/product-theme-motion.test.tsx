import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import {ThemeTone,ThemeSurface} from '@/components/calculator/ThemeTone';
afterEach(cleanup);
it('keeps decorative theme paints out of the global game selector and announces the label once',()=>{
 const {container,rerender}=render(<h1>Build your <ThemeTone game="valorant">boost</ThemeTone><ThemeSurface game="valorant"/></h1>);
 expect(screen.getByRole('heading',{name:'Build your boost'})).toBeInTheDocument();expect(container.querySelector('[data-boost-game]')).toBeNull();
 rerender(<h1>Build your <ThemeTone game="cs2">boost</ThemeTone><ThemeSurface game="cs2"/></h1>);
 expect(screen.getByRole('heading',{name:'Build your boost'})).toBeInTheDocument();expect(container.querySelector('.product-tone')).toHaveAttribute('data-tone','cs2');expect(container.querySelector('[data-boost-game]')).toBeNull();
});
