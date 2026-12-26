# Picture sources

The ballot box, the balls and the table are our own Blender models, rendered with Cycles. These scans are in the materials and the light. All of them are CC0.

| Used for | Scan | From |
| --- | --- | --- |
| Lid, box front and table wood | [Walnut Veneer 02](https://polyhaven.com/a/walnut_veneer_02) and [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) | Poly Haven |
| Light and reflections | [Photo Studio Loft Hall](https://polyhaven.com/a/photo_studio_loft_hall) | Poly Haven |
| Smudges on brass, wax and balls | [Surface Imperfections 003](https://ambientcg.com/view?id=SurfaceImperfections003) | ambientCG |
| Slip in the box and paper on the page | [Paper 005](https://ambientcg.com/view?id=Paper005) | ambientCG |

To render a layout, put the scans in one folder and run `art/run.sh <layout> <out> <scans> <scale> <samples> <passes>`, with `base,rows,red,lid,cut` as the passes. Then `python3 art/pack.py <out>` writes the web pictures and `web/src/box.json`.
