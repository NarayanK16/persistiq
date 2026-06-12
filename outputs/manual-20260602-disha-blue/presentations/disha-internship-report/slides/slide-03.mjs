import { bg, footer, title, panel, label, node, arrow, C } from "./common.mjs";
export async function slide03(presentation, ctx) {
  const slide=presentation.slides.add(); bg(slide,ctx); title(slide,ctx,"chapter 1","KronoTech Labs links EdTech training with product-oriented software development.",3);
  panel(slide,ctx,62,202,360,330,C.white); label(slide,ctx,"Company Snapshot",88,232,250,30,{size:24,color:C.ink,bold:true,typeface:"Aptos Display"});
  label(slide,ctx,"Belagavi-based technology company operating across software development, product innovation, and educational technology.",88,280,282,78,{size:17,color:C.muted});
  label(slide,ctx,"Key reported signals",88,382,180,24,{size:14,color:C.ink,bold:true}); label(slide,ctx,"MoU with VTU\n50+ interns engaged\nTraining in GenAI, RPA, Salesforce, Power BI, ML, Java, Python, DSA",88,418,290,88,{size:16,color:C.ink});
  node(slide,ctx,"Management & mentors",520,216,206,92,C.blue,"scope, review, training direction"); node(slide,ctx,"Academic institutions",882,216,206,92,C.sky,"internship and career readiness"); node(slide,ctx,"Students & interns",520,414,206,92,C.teal,"practical exposure and product work"); node(slide,ctx,"Industry users",882,414,206,92,C.amber,"solutions and skilled talent");
  panel(slide,ctx,728,322,152,88,C.band); label(slide,ctx,"KronoTech\nLabs",752,348,104,42,{size:21,color:C.blue,bold:true,align:"center",typeface:"Aptos Display"}); arrow(slide,ctx,726,262,876,"#93C5FD"); arrow(slide,ctx,726,460,876,"#93C5FD");
  footer(slide,ctx,3); return slide;
}
