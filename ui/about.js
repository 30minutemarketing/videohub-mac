// About page: who makes this Mac edition, what it is for and where its community lives.
const LINKS = {
  skool: 'https://www.skool.com/affiliating',
  company: 'https://fixintoomedia.com/',
  founder: 'https://fixintoomedia.com/garry-lynn-baker.html',
  upstream: 'https://github.com/TensaikunYT/Videohub',
  releases: 'https://github.com/30minutemarketing/videohub-mac/releases',
};

export async function aboutPage(page, h, api) {
  const link = (href, text, cls) => h('a', { href, class: cls, target: '_blank', rel: 'noopener noreferrer' }, text);
  const panel = (title, ...kids) => h('div', { class: 'panel about-panel' }, h('h2', {}, title), kids);
  const version = h('span', {}, 'Version …');
  page.append(
    h('h1', {}, 'About VideoHub for Mac'),
    h('p', { class: 'sub' }, 'A local review studio and render queue for videos written as code.'),
    h('p', { class: 'row about-version' }, version, link(LINKS.releases, 'Release notes and updates')),
    panel('Who am I?',
      h('p', { class: 'about-name' }, 'Garry Lynn Baker'),
      h('p', { class: 'muted' }, 'Founder · Fixintoo Media LLC'),
      h('p', {}, 'Marketer. Publisher. Creator. Business builder. I build and operate practical online businesses at the intersection of media, marketing, publishing, digital products and technology.'),
      h('p', { class: 'row' }, link(LINKS.company, 'Fixintoo Media'), link(LINKS.founder, 'More about Garry'))),
    panel('What this is for',
      h('p', {}, 'VideoHub for Mac is for people who want to use videos to help build a profitable online business, with Smarter Soccer Starts Here as an example.'),
      h('p', {}, 'Ask Claude Code or OpenCode for a video, watch it live from its code, leave notes on the frames, send the fixes back, and render when you are ready.')),
    panel('Join the community',
      h('p', {}, 'I share this tool in my Skool community, for people who want to use it to build their online business with video.'),
      h('p', {}, link(LINKS.skool, 'Join me on Skool', 'about-cta'))),
    panel('Which computers',
      h('p', {}, 'Made for macOS and tested on an Apple M4 MacBook Air. Other Macs may work but have not been tested. It does not run on Windows or Linux.')),
    h('p', { class: 'dim about-credit' }, 'Based on the open-source ', link(LINKS.upstream, 'VideoHub by TensaikunYT'), ', used under the MIT License.'));
  const config = await api('/api/config').catch(() => ({}));
  version.textContent = config.version ? 'Version ' + config.version : 'Version unavailable';
}
