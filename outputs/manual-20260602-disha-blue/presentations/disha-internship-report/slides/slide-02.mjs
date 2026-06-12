import { bg, footer, title, panel, label, arrow, C } from "./common.mjs";
export async function slide02(presentation, ctx) {
  const slide = presentation.slides.add(); bg(slide, ctx); title(slide, ctx, "report arc", "The four chapters move from company context to implemented AI outcomes.", 2);
  const xs=[82,360,638,916], chapters=[["Chapter 1","Company Context","KronoTech Labs, sector, stakeholders, services"],["Chapter 2","Internship Activities","week-wise implementation of six ML modules"],["Chapter 3","Outcomes","technical skills, responsibilities, soft skills, career direction"],["Chapter 4","Conclusion","bridge from classroom theory to product-ready AI systems"]];
  chapters.forEach((c,i)=>{panel(slide,ctx,xs[i],248,226,250,C.white);label(slide,ctx,c[0],xs[i]+20,272,130,22,{size:13,color:C.blue,bold:true});label(slide,ctx,c[1],xs[i]+20,314,178,58,{size:25,color:C.ink,bold:true,typeface:"Aptos Display"});label(slide,ctx,c[2],xs[i]+20,396,178,76,{size:15,color:C.muted}); if(i<3) arrow(slide,ctx,xs[i]+226,378,xs[i+1]-12,"#93C5FD");});
  label(slide,ctx,"Academic presentation logic: show context, prove implementation, explain learning, then conclude with career relevance.",86,556,960,34,{size:19,color:C.ink});
  footer(slide,ctx,2); return slide;
}
