import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import {CoachingPreview} from '@/components/CoachingPreview';
import {LocaleProvider} from '@/i18n/LocaleContext';
afterEach(cleanup);
it('loads only lazy reference thumbnails until Play and resets the embed when switching videos',()=>{
 const {container}=render(<LocaleProvider><CoachingPreview/></LocaleProvider>);expect(container.querySelector('iframe')).toBeNull();
 expect(container.querySelectorAll('.coaching-video-options img[loading=lazy]')).toHaveLength(3);
 fireEvent.click(screen.getByRole('button',{name:/Play video .*Horcus Gridshot/}));expect(container.querySelector('iframe')?.src).toContain('youtube-nocookie.com/embed/');
 fireEvent.click(screen.getByRole('button',{name:/Tracking Smooth control/}));expect(container.querySelector('iframe')).toBeNull();expect(screen.getByRole('button',{name:/Play video .*Aimlabs Tracking/})).toBeInTheDocument();
});
