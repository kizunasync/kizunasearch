<script setup lang="ts">
import {ref,computed,reactive} from 'vue'
import {Search,Table2,Database,ArrowRight,KeyRound,ShieldCheck,SlidersHorizontal,Braces,RotateCcw,Columns3,Download,X,Check,Info,ChevronDown,Layers,Headphones} from '@lucide/vue'

const labels={search:'Search',highlight:'Highlight',filter:'Filter',facet:'Facet',sort:'Sort',result:'Return'}
type Choice=keyof typeof labels
function col(name:string,type='text',flags='',weight=1){
  return {name,type,search:flags.includes('s'),highlight:flags.includes('h'),filter:flags.includes('f'),facet:flags.includes('a'),sort:flags.includes('o'),result:flags.includes('r'),weight}
}
function table(name:string,fields:ReturnType<typeof col>[],schema='public'){
  return {name, schema, fields:[col('id','uuid','r'),...fields,col('published','bool')], published:true,anon:true,authenticated:true,prefix:true,typos:true}
}
function initial(){return [
  table('products',[col('name','text','shr',5),col('description','text','shr'),col('brand','text','far'),col('price','numeric','for'),col('image_url','text','r')]),
  table('brands',[col('name','text','r'),col('country','text','r'),col('website','text','r')]),
  table('categories',[col('title','text','r'),col('description','text','r')]),
  table('reviews',[col('title','text','r'),col('body','text','r'),col('rating','int4','r'),col('created_at','date')]),
  table('articles',[col('title','text','r'),col('summary','text','r'),col('author','text','r')],'content')
]}
type Table=ReturnType<typeof table>
const tables=reactive(initial())
const active=ref(0),schema=ref('public'),filter=ref(''),tab=ref('Columns')
const current=computed(()=>tables[active.value])
const modal=ref<HTMLDialogElement>()
function select(i:number){active.value=i; tab.value='Columns'}
function schemaChanged(){select(tables.findIndex(t=>t.schema===schema.value));filter.value=''}
function reset(){tables.splice(0,tables.length,...initial());schema.value='public';schemaChanged()}
const visible=computed(()=>tables.map((t,i)=>({t,i})).filter(({t})=>t.schema===schema.value&&t.name.includes(filter.value.toLowerCase().trim())))
function count(t:Table){return t.fields.filter(c=>c.search).length}
function choices(c:ReturnType<typeof col>,k:Choice){
  if(k==='search'&&c.type!=='text')return 'Only text fields support keyword search in this example.'
  if(k==='highlight'&&!(c.search&&c.result))return 'Enable Search and Return to highlight this column.'
  if(k==='facet'&&!c.filter)return 'Enable Filter first to group results by this value.'
  if(k==='result'&&c.name==='id')return 'Results use the primary key to identify each row.'
  return ''
}
function sync(c:ReturnType<typeof col>){
  if(!c.search||!c.result)c.highlight=false
  if(!c.filter)c.facet=false
}
function config(t:Table){
  const names=(k:Choice)=>t.fields.filter(c=>c[k]).map(c=>c.name)
  return {name:t.name,table:t.schema+'.'+t.name,key:'id',search:Object.fromEntries(t.fields.filter(c=>c.search).map(c=>[c.name,c.weight])),highlight:names('highlight'),filter:names('filter'),facet:names('facet'),sort:names('sort'),return:names('result'),where:t.published?{published:true}:{},roles:['anon','authenticated'].filter(r=>t[r as 'anon'|'authenticated']),typos:t.typos?'auto':'off',prefix:t.prefix}
}
const indexes=computed(()=>tables.filter(count).map(config))
const invalid=computed(()=>indexes.value.find(x=>!x.roles.length))
const json=computed(()=>JSON.stringify({version:1,indexes:indexes.value},null,2))
function download(){
  const url=URL.createObjectURL(new Blob([json.value+'\n'],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='kizunasearch.jsonc';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
</script>
<template>
<header>
  <div class="brand"><span class="symbol"><Search :size="20" :stroke-width="3"/></span>KizunaSearch</div>
  <span class="sep">/</span><div class="project"><Headphones/>Audio shop</div>
  <span class="sample">Sample project</span>
  <button class="ghost end" @click="reset"><RotateCcw/>Reset sample</button>
</header>
<div class="workspace">
  <aside>
    <div class="label"><Database/>Database</div>
    <label class="schema"><Layers/><select v-model="schema" @change="schemaChanged" aria-label="Schema"><option>public</option><option>content</option></select><ChevronDown/></label>
    <label class="filter"><Search/><input v-model="filter" type="search" placeholder="Filter tables…" aria-label="Filter tables"></label>
    <div class="caption">Tables</div>
    <div class="list">
      <button v-for="{t,i} in visible" :key="t.name" :class="{chosen:active===i}" @click="select(i)" :aria-current="active===i?'page':undefined">
        <Table2/>{{t.name}}<span class="end count" v-if="count(t)" :title="count(t)+' searchable columns'">{{count(t)}}</span>
      </button>
      <p v-if="!visible.length">No matching tables.</p>
    </div>
    <div class="aside-note"><Info/><div><b>Preview mode</b><p>You can export the draft without connecting a database.</p></div></div>
  </aside>
  <main>
    <div class="heading">
      <div><div class="crumb">Search indexes <span>/</span> Configure</div>
        <h1><span>{{schema}}.</span>{{current.name}}</h1>
      </div>
      <button class="primary" :disabled="!indexes.length" @click="modal?.showModal()">Review setup<ArrowRight/></button>
    </div>
    <nav aria-label="Index settings">
      <button v-for="(icon,label) in {'Columns':Columns3,'Access & matching':SlidersHorizontal,'Config':Braces}" :key="label" :class="{active:tab===label}" :aria-pressed="tab===label" @click="tab=String(label)"><component :is="icon"/>{{label}}</button>
    </nav>
    <template v-if="tab==='Columns'">
      <p class="hint">Choose which columns to search. Higher weights give matches more influence on ranking.</p>
      <div class="grid">
        <table>
          <thead><tr><th>Column</th><template v-for="(label,k) in labels" :key="k"><th>{{label}}</th><th v-if="k==='search'">Weight</th></template></tr></thead>
          <tbody>
            <tr v-for="c in current.fields" :key="current.name+c.name">
              <th scope="row"><div class="rowname">{{c.name}}<KeyRound v-if="c.name==='id'" class="key"/></div><small>{{c.type}}</small></th>
              <template v-for="(label,k) in labels" :key="k">
                <td :title="choices(c,k)||label+' '+c.name">
                  <label class="tick" v-if="!choices(c,k)||c[k]"><input type="checkbox" v-model="c[k]" @change="sync(c)" :disabled="!!choices(c,k)" :aria-label="label+' '+c.name"><Check/></label>
                  <span class="dash" v-else :aria-label="choices(c,k)">–</span>
                </td>
                <td v-if="k==='search'"><select v-if="c.search" class="weight" v-model.number="c.weight" :aria-label="'Weight '+c.name"><option v-for="w in 10" :key="w" :value="w">{{w}}×</option></select><span class="dash" v-else>–</span></td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="summary">
        <span>{{count(current)}} searchable · {{config(current).return.length}} returned</span>
        <button @click="tab='Access & matching'"><ShieldCheck/>{{current.published?'published = true':'All permitted rows'}}<ArrowRight/></button>
      </div>
      <p class="notice" v-if="!count(current)">Select a text column to include this table in the draft.</p>
    </template>
    <template v-else-if="tab==='Access & matching'">
      <p class="hint">These rules narrow the rows each caller can already read under row-level security.</p>
      <section>
        <h2>Visible rows</h2>
        <label><input type="checkbox" v-model="current.published">Require published = true</label>
        <h2>Who can call this search?</h2>
        <label><input type="checkbox" v-model="current.anon">Anonymous visitors <code>anon</code></label>
        <label><input type="checkbox" v-model="current.authenticated">Signed-in users <code>authenticated</code></label>
        <p class="warning" v-if="!current.anon&&!current.authenticated">Choose at least one role before exporting.</p>
        <h2>Matching</h2>
        <label><input type="checkbox" v-model="current.typos">Allow typo correction</label>
        <label><input type="checkbox" v-model="current.prefix">Match an unfinished last word</label>
      </section>
    </template>
    <template v-else>
      <div class="summary"><b>kizunasearch.jsonc</b><button @click="download" :disabled="!!invalid||!indexes.length"><Download/>Download config</button></div>
      <pre>{{json}}</pre>
    </template>
  </main>
</div>
<dialog ref="modal" aria-labelledby="review">
  <div class="heading"><h2 id="review">Review setup</h2><button aria-label="Close review" @click="modal?.close()"><X/></button></div>
  <p>This sample exports a configuration file. It makes no database changes.</p>
  <article v-for="x in indexes" :key="x.table">
    <b>{{x.table}}</b>
    <p>Search {{Object.entries(x.search).map(([k,v])=>k+' ('+v+'×)').join(', ')}}</p>
    <p>Return {{x.return.join(', ')}}</p>
    <p>{{x.where.published?'Published rows only':'All permitted rows'}} · {{x.roles.join(', ')||'No role selected'}}</p>
  </article>
  <p v-if="invalid" class="warning">Choose an application role for {{invalid.table}} under Access & matching.</p>
  <div class="actions"><button @click="modal?.close()">Back to editor</button><button class="primary" :disabled="!!invalid||!indexes.length" @click="download"><Download/>Download config</button></div>
</dialog>
</template>
