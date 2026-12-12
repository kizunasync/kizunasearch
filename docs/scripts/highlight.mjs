import { writeFile } from 'node:fs/promises'
import { codeToHtml } from 'shiki'
import examples from '../generated/platforms.mjs'

for (const [kind, items] of Object.entries(examples)) {
  const rendered = await Promise.all(items.map(async item => ({
    ...item,
    setup: {
      ...item.setup,
      html: await codeToHtml(item.setup.source, { lang: item.setup.lang, theme: 'github-dark' }),
    },
    html: await codeToHtml(item.code, { lang: item.lang, theme: 'github-dark' }),
    nativeHtml: await codeToHtml(item.native, { lang: item.lang, theme: 'github-dark' })
  })))
  await writeFile('generated/' + kind + '.mjs', 'export default ' + JSON.stringify(rendered) + '\n')
}
