import OSS from "ali-oss";
import chalk from "chalk";
import minimist from "minimist";
import path from "path";
import { access, mkdir } from "fs/promises";

/**
 * 命令行参数
 * OSS_KEY: 对应 OSS accessKeyId
 * OSS_SECRET: 对应 OSS accessKeySecret
 * project: 项目打包目录（例子: app）
 * branch: 分支名
 * htmlPrefix: index.html 文件在 OSS 上的存储目录
 * htmlOutputDir: 拉取 index.html 文件时的本地输出目录
 * htmlFile: 当前构建产物 index.html 文件路径
 */
const argv = minimist(process.argv.slice(2));

const client = new OSS({
  region: "oss-cn-hangzhou",
  accessKeyId: argv.OSS_KEY,
  accessKeySecret: argv.OSS_SECRET,
  bucket: "beicai-dev",
});

const QueueStep = 50;

async function main() {
  await downloadHtml();
  await uploadHtml();
}

async function downloadHtml() {
  const prefix = path.posix.join(argv.htmlPrefix, argv.project, "/");
  await downloadHtmlPage(prefix);
}

async function downloadHtmlPage(prefix, marker) {
  const params = { prefix, "max-keys": 1000 };
  if (marker) params.marker = marker;

  const list = await client.list(params);
  const objects = list.objects || [];

  for (let i = 0; i < objects.length; i += QueueStep) {
    const currentObjects = objects.slice(i, i + QueueStep);
    await Promise.all(
      currentObjects.map(async (object) => {
        const relativePath = object.name.slice(argv.htmlPrefix.length).replace(/^\/+/, "");
        if (!relativePath || relativePath.endsWith("/")) return;

        const outputPath = path.resolve(argv.htmlOutputDir, relativePath);
        if (await exists(outputPath)) return;

        await mkdir(path.dirname(outputPath), { recursive: true });
        await client.get(object.name, outputPath);
        console.log(chalk.green("download", object.name));
      }),
    );
  }

  if (list.isTruncated && list.nextMarker) {
    await downloadHtmlPage(prefix, list.nextMarker);
  }
}

async function uploadHtml() {
  const branch = argv.branch || process.env.CI_COMMIT_BRANCH;
  const fileName = path.basename(argv.htmlFile);
  const htmlObjectName = path.posix.join(argv.htmlPrefix, argv.project, branch, fileName);
  await client.put(htmlObjectName, path.normalize(path.resolve(argv.htmlFile)));
  console.log(chalk.green("success", htmlObjectName));
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

main();
