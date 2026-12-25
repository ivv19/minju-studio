# 山水小镇的构图与素材参考

这份笔记记录创作参考和后续验收建议。六套场景是原创的地域主题组合，未按真实村镇的测绘图复建。下列线上资料均已打开核对，未从画作、文物照片或其他项目中提取图像、网格或代码。

## 山水与烟火气

1. [故宫博物院藏《王希孟千里江山图卷》](https://www.dpm.org.cn/collection/paint/228354.html)把长卷的山体分成多段，长桥和流水连接不同片区。镇域可以先定主峰、低鞍和临水台地的位置，再让房舍占据平缓处。远看要保留一段能连续读出的水面，近看要能辨出渡口、山路与屋舍的关系。
2. [故宫博物院藏《张择端清明上河图卷》](https://www.dpm.org.cn/collection/paint/228226.html)里，郊野、桥渡和城内街道呈现出不同的建筑密度。桥头宜集中摊铺和货物，沿岸留出装卸与行走的空间。帆船停在开阔水域，桥洞附近安排低矮的小舟，避免桅杆穿过桥面。
3. [《山海经·南山经》招摇山一节](https://zh.wikisource.org/wiki/山海經/南山經)写到临海的山、有金玉的岩层、开青花的祝余和花有光彩的迷谷。可以把“瑰丽”落到局部的色彩变化上。岩层由暖赭过渡到石绿，阴面沉进黛青，入夜让少数岸边树冠显出琥珀光。这里的配色和植物位置是创作演绎。
4. [《徽州古建的守望与新生》](https://jtj.huainan.gov.cn/ggfw/wwzb/551749787.html)描述宏村北面靠山、南面临溪，成片民居以粉墙黛瓦衬托山色。[福建省住建厅转载的晋江五店市报道](https://zjt.fujian.gov.cn/hygl/lsfm/202603/t20260309_7107601.htm)记录了红砖、红瓦与石材交错砌筑的地方特征。地形决定聚落位置，屋顶和墙面颜色帮助人从远处认出不同地域。

## 六套场景的构图检查

以下是用于评图的建议。每次调整后可保留同机位的材质总览、白模俯视和街面近景，检查变化是否真的改善空间关系。

| 场景 | 远景看什么 | 回到地面检查什么 |
| --- | --- | --- |
| 徽州市集 | 桥头、茶楼和沿岸市集形成一条可追踪的游线 | 摊位避开通往桥头的主路，装卸口不挡入口 |
| 闽南街市 | 码头边的红瓦屋群和宽阔水面互相衬托 | 船身与岸线留有间隙，桅杆远离低桥 |
| 陕北窑院 | 暖色沟壑分层，窑口沿崖排列，河谷低于院落 | 门前留出晒场，陡坡和河岸不穿过窑口 |
| 徽州里巷 | 屋脊随岸线错落，巷口通向开阔的水岸 | 月洞门外有可见的下一段路径或庭院 |
| 江南茶亭 | 亭子临水，主峰避开亭顶，岸边保留倒影空间 | 从亭中看水时柱子和植被没有完全遮住对岸 |
| 临街茶楼 | 二层楼与周围的低屋形成明确高差 | 从楼上可眺望码头或河道，入口能连接街面 |

## 可重复使用的资源

实现使用项目原有的 Three.js 和其附带的 ImprovedNoise 生成山脊与坡面，参照[官方地形示例](https://threejs.org/examples/webgl_geometry_terrain.html)对不同尺度的噪声分层。建筑使用已有 Sculta 依赖和本地生成规则。水面使用 Three.js 的 Reflector，山石复用 Poly Haven 的 Rock Face 03 法线及遮蔽贴图。

| 来源 | 可用做法与边界 |
| --- | --- |
| [Poly Haven 资产许可](https://polyhaven.com/license) | 模型、纹理和 HDRI 资产采用 CC0，允许修改和随成品再分发。项目已有 [Rock Face 03](https://polyhaven.com/a/rock_face_03)、[Rough Wood](https://polyhaven.com/a/rough_wood) 和 [Monastery Stone Floor](https://polyhaven.com/a/monastery_stone_floor) 的本地贴图。前两组在 `assets/materials`，石板在 `public/stage`。可复用其颜色、法线和表面参数贴图，避免为每座房屋重复打包。网页配图、商标和接口使用另有规则。 |
| [Lingdong Huang 的 Shan, Shui](https://github.com/LingDong-/shan-shui-inf) | 这个开源项目用数学函数与噪声生成可滚动的矢量山水长卷。可借鉴其远近层次和疏密节奏。若后续复制或改写实质性代码，按[原项目 MIT 许可](https://raw.githubusercontent.com/LingDong-/shan-shui-inf/master/LICENSE)保留版权和许可声明。 |
| [Red Blob Games 地形教程](https://www.redblobgames.com/maps/terrain-from-noise/) | 参考多尺度噪声、山脊和高度分布的思路。可以先定山体轮廓，再叠加较小尺度的岩面变化，建筑和桥头附近保留平地。 |
| [Three.js 的 InstancedMesh 文档](https://threejs.org/docs/pages/InstancedMesh.html) | 同一几何与材质、不同空间变换的树木或房屋可在预览中合批，降低绘制调用。导出时仍要检查是否保留构件名称、层级和位置，另测 Blender 中的独立移动。 |

画作页、原文、报道与教程只作为构图和技术参考。把外部作品放进资源包前，需逐项核对对应文件的授权范围，尤其要区分预览图片和可再分发的素材文件。
