// EGYPTRA standalone responsive PDF flipbook
const BOOK_URL = "https://pub-9ded23dbe03140e887803f1f2f435a31.r2.dev/Egyptra.pdf";
const BOOK_TITLE = "دليل EGYPTRA";
pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

let pdfDoc = null, flipBook = null, currentScale = 1;
let renderedPages = new Set(), renderJobs = new Map();
const $ = id => document.getElementById(id);
const bookHost = $("bookHost");
const statusEl = $("status");
$("year").textContent = new Date().getFullYear();

function setStatus(message){ statusEl.textContent = message; }
function currentPage(){ return flipBook ? flipBook.getCurrentPageIndex() + 1 : 1; }

async function start(){
  $("bookTitle").textContent = BOOK_TITLE;
  try{
    const task = pdfjsLib.getDocument({url:BOOK_URL, rangeChunkSize:1048576, disableAutoFetch:false, disableStream:false});
    pdfDoc = await task.promise;
    createPageShells(pdfDoc.numPages);
    createFlipbook();
    buildPageIndex(pdfDoc.numPages);
    await renderAround(1);
    updatePageUI(1);
    setStatus(`تم تحميل الكتاب بنجاح — ${pdfDoc.numPages} صفحة`);
  }catch(error){
    console.error(error);
    bookHost.innerHTML = `<div class="loading-card"><b>تعذر فتح الكتاب</b><span>تأكد من اتصال الإنترنت وإتاحة ملف PDF من رابط التخزين.</span><small>${escapeHtml(error.message || "")}</small></div>`;
    setStatus("حدث خطأ أثناء تحميل الكتاب");
  }
}

function createPageShells(count){
  bookHost.innerHTML = "";
  const fragment = document.createDocumentFragment();
  for(let n=1;n<=count;n++){
    const page=document.createElement("div");
    page.className="page"; page.dataset.page=String(n);
    page.innerHTML=`<span class="page-placeholder">صفحة ${n}</span>`;
    fragment.appendChild(page);
  }
  bookHost.appendChild(fragment);
}

function createFlipbook(){
  const mobile=window.matchMedia("(max-width: 600px)").matches;
  flipBook=new St.PageFlip(bookHost,{
    width:mobile?300:430,height:mobile?420:560,size:"stretch",
    minWidth:220,maxWidth:900,minHeight:280,maxHeight:1100,
    maxShadowOpacity:.22,showCover:true,mobileScrollSupport:true,
    usePortrait:true,startPage:0,drawShadow:true,flippingTime:550,
    autoSize:true
  });
  flipBook.loadFromHTML(bookHost.querySelectorAll(".page"));
  flipBook.on("flip",event=>{
    const n=event.data+1;
    updatePageUI(n); renderAround(n);
  });
}


async function renderAround(center) {

    if (!pdfDoc) return;

    const jobs = [];

    // Current page + one page before and after
    for (
        let n = Math.max(1, center - 1);
        n <= Math.min(pdfDoc.numPages, center + 1);
        n++
    ) {

        if (!renderedPages.has(n)) {
            jobs.push(renderPage(n));
        }

    }

    await Promise.allSettled(jobs);
}



async function renderPage(n) {

    if (renderedPages.has(n)) return;

    if (renderJobs.has(n)) {
        return renderJobs.get(n);
    }

    const job = (async () => {

        const page = await pdfDoc.getPage(n);

        const shell = bookHost.querySelector(
            `[data-page="${n}"]`
        );

        if (!shell) return;

        // Original PDF dimensions
        const baseViewport = page.getViewport({
            scale: 1
        });

        // Actual visible page dimensions in CSS pixels
        const pageWidth = shell.clientWidth;
        const pageHeight = shell.clientHeight;

        if (!pageWidth || !pageHeight) return;

        // Fit PDF inside the available page area
        const fitScale = Math.min(
            pageWidth / baseViewport.width,
            pageHeight / baseViewport.height
        );

        // High DPI rendering for sharp text and images
        const deviceRatio = Math.min(
            window.devicePixelRatio || 1,
            3
        );

        let renderScale = fitScale * deviceRatio * currentScale;

        // Prevent excessive memory consumption on mobile
        const MAX_PIXELS = 14000000;

        let estimatedPixels =
            baseViewport.width *
            baseViewport.height *
            renderScale *
            renderScale;

        if (estimatedPixels > MAX_PIXELS) {

            renderScale *= Math.sqrt(
                MAX_PIXELS / estimatedPixels
            );

        }

        const viewport = page.getViewport({
            scale: renderScale
        });

        const canvas = document.createElement("canvas");

        const context = canvas.getContext("2d", {
            alpha: false
        });

        // Internal resolution (high quality)
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        // Display size (normal CSS dimensions)
        canvas.style.width = "100%";
        canvas.style.height = "100%";
        canvas.style.objectFit = "contain";
        canvas.style.display = "block";

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";

        shell.replaceChildren(canvas);

        await page.render({
            canvasContext: context,
            viewport: viewport,
            intent: "display",
            enableWebGL: true
        }).promise;

        renderedPages.add(n);

    })();

    renderJobs.set(n, job);

    try {
        await job;
    } finally {
        renderJobs.delete(n);
    }
}


function buildPageIndex(count){
  const toc=$("toc"); toc.innerHTML="";
  const fragment=document.createDocumentFragment();
  for(let n=1;n<=count;n++){
    const button=document.createElement("button");
    button.type="button"; button.textContent=`الصفحة ${n}`; button.dataset.page=String(n);
    button.addEventListener("click",()=>{goToPage(n);closeToc();});
    fragment.appendChild(button);
  }
  toc.appendChild(fragment);
  $("pageSlider").max=String(count);
}

function goToPage(n){
  if(!flipBook||!pdfDoc)return;
  const target=Math.max(1,Math.min(pdfDoc.numPages,n));
  flipBook.turnToPage(target-1); updatePageUI(target); renderAround(target);
}
function updatePageUI(n){
  if(!pdfDoc)return;
  $("pageCount").textContent=`${n} / ${pdfDoc.numPages}`;
  $("pageSlider").value=String(n);
  document.querySelectorAll("#toc button").forEach(b=>b.classList.toggle("active",Number(b.dataset.page)===n));
  $("prevPage").disabled=$("prevBottom").disabled=n<=1;
  $("nextPage").disabled=$("nextBottom").disabled=n>=pdfDoc.numPages;
}
function changeZoom(delta){
  currentScale=Math.max(.75,Math.min(1.6,Math.round((currentScale+delta)*100)/100));
  $("zoomValue").textContent=`${Math.round(currentScale*100)}%`;
  renderedPages.clear();
  bookHost.querySelectorAll(".page").forEach(el=>el.innerHTML=`<span class="page-placeholder">صفحة ${el.dataset.page}</span>`);
  renderAround(currentPage());
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function openToc(){ $("bookLayout").classList.add("toc-open"); $("tocBackdrop").classList.add("show"); }
function closeToc(){ $("bookLayout").classList.remove("toc-open"); $("tocBackdrop").classList.remove("show"); }
$("toggleToc").addEventListener("click",openToc);
$("closeToc").addEventListener("click",closeToc);
$("tocBackdrop").addEventListener("click",closeToc);
$("tocSearch").addEventListener("input",e=>{
  const q=e.target.value.trim();
  $("toc").querySelectorAll("button").forEach(b=>b.hidden=q!==""&&!b.textContent.includes(q));
});
$("prevPage").addEventListener("click",()=>flipBook?.flipPrev());
$("nextPage").addEventListener("click",()=>flipBook?.flipNext());
$("prevBottom").addEventListener("click",()=>flipBook?.flipPrev());
$("nextBottom").addEventListener("click",()=>flipBook?.flipNext());
$("pageSlider").addEventListener("input",e=>goToPage(Number(e.target.value)));
$("zoomIn").addEventListener("click",()=>changeZoom(.1));
$("zoomOut").addEventListener("click",()=>changeZoom(-.1));

const fullscreenButton = $("fullscreen");
const fullscreenTarget = $("bookLayout");

fullscreenButton.addEventListener("click", async () => {
    try {
        if (!document.fullscreenElement) {
            await fullscreenTarget.requestFullscreen();
        } else {
            await document.exitFullscreen();
        }
    } catch (error) {
        console.error("Fullscreen error:", error);
        setStatus("تعذر تشغيل وضع ملء الشاشة");
    }
});

document.addEventListener("fullscreenchange", () => {

    const active =
        document.fullscreenElement === fullscreenTarget;

    fullscreenButton.querySelector("span").textContent =
        active ? "إنهاء ملء الشاشة" : "ملء الشاشة";

    fullscreenButton.title =
        active ? "إنهاء ملء الشاشة (Esc)" : "ملء الشاشة";

    setTimeout(() => {
        const page = currentPage();

        if (pdfDoc) {
            renderedPages.clear();

            bookHost.querySelectorAll(".page").forEach(el => {
                el.innerHTML =
                    `<span class="page-placeholder">صفحة ${el.dataset.page}</span>`;
            });

            renderAround(page);
        }
    }, 250);

});

document.addEventListener("keydown",e=>{
  if(e.key==="ArrowLeft")flipBook?.flipNext();
  if(e.key==="ArrowRight")flipBook?.flipPrev();
  if(e.key==="Escape")closeToc();
});
let resizeTimer;
window.addEventListener("resize",()=>{
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(()=>{
    // PageFlip uses stretch sizing; refresh nearby PDF canvases for the new viewport.
    const n=currentPage(); renderedPages.clear();
    bookHost.querySelectorAll(".page").forEach(el=>el.innerHTML=`<span class="page-placeholder">صفحة ${el.dataset.page}</span>`);
    renderAround(n);
  },220);
});
start();
