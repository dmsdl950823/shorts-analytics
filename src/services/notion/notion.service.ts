import { Client } from "@notionhq/client";
import type { ShortsResearchResponse } from "../../domain/shorts.js";

export interface NotionShortsPage {
  id: string;
  url: string;
  status: string | null;
}

type NotionProperty = Record<string, unknown>;

const NOTION_PROPS = {
  title: "제목",
  url: "URL",
  status: "Status",
  platform: "SNS 타입",
  category: "카테고리",
  hookType: "Hook 카테고리",
  hookFormula: "Hook Formula",
  emotion: "Emotion",
  viewCount: "조회수",
  duration: "초 (ms)",
  text: "텍스트",
  analyzedAt: "분석일자",
  originalUrl: "원본URL",
} as const;

interface NotionLogger {
  info(data: Record<string, unknown>, message: string): void;
  error(data: Record<string, unknown>, message: string): void;
}

export class NotionShortsService {
  private readonly client: Client;
  private dataSourceId: string | null = null;
  private dataSourcePropertiesLogged = false;
  private dataSourceProperties: Record<
    string,
    { id?: string; type?: string; name?: string }
  > | null = null;

  constructor(
    apiKey: string,
    private readonly databaseId: string,
    private readonly logger?: NotionLogger,
  ) {
    this.client = new Client({ auth: apiKey });
  }

  async queryPendingShorts(limit: number): Promise<NotionShortsPage[]> {
    const response = await this.client.dataSources.query({
      data_source_id: await this.getDataSourceId(),
      page_size: limit,
      filter: {
        property: NOTION_PROPS.status,
        status: {
          equals: "NEW",
        },
      },
      sorts: [
        {
          timestamp: "created_time",
          direction: "descending",
        },
      ],
    });

    return response.results.map((page: unknown) => toShortsPage(page));
  }

  async findByUrlHash(urlHash: string): Promise<NotionShortsPage | null> {
    const response = await this.client.dataSources.query({
      data_source_id: await this.getDataSourceId(),
      page_size: 1,
      filter: {
        and: [
          {
            property: NOTION_PROPS.text,
            rich_text: {
              contains: `urlHash: ${urlHash}`,
            },
          },
          {
            property: NOTION_PROPS.status,
            status: {
              equals: "DONE",
            },
          },
        ],
      },
    });

    const page = response.results[0];
    return page ? toShortsPage(page) : null;
  }

  async markProcessing(pageId: string): Promise<void> {
    await this.updateProperties(pageId, {
      [NOTION_PROPS.status]: status("PROCESSING"),
    });
  }

  async markDone(
    pageId: string,
    result: ShortsResearchResponse,
    urlHash: string,
    sourceUrl: string,
  ): Promise<void> {
    const hookFormulaName = getHookFormulaName(result);
    await this.updateProperties(pageId, {
      [NOTION_PROPS.status]: status("DONE"),
      [NOTION_PROPS.title]: title(result.video.title),
      [NOTION_PROPS.url]: url(sourceUrl),
      [NOTION_PROPS.platform]: select("YouTube"),
      [NOTION_PROPS.category]: select(result.analysis?.category ?? "미분류"),
      [NOTION_PROPS.hookType]: toMultiSelect(getHookCategory(result)),
      [NOTION_PROPS.hookFormula]: await this.toSelectLikeProperty(
        NOTION_PROPS.hookFormula,
        hookFormulaName,
      ),
      [NOTION_PROPS.emotion]: toMultiSelect(getEmotion(result)),
      [NOTION_PROPS.viewCount]: number(result.video.viewCount),
      [NOTION_PROPS.duration]: number(toDurationMs(result.video.duration)),
      [NOTION_PROPS.text]: richText(result.transcript.fullText ?? ""),
      [NOTION_PROPS.analyzedAt]: date(new Date().toISOString()),
      [NOTION_PROPS.originalUrl]: select("YouTube"),
    });
    await this.replaceResearchReport(pageId, result, urlHash, sourceUrl);
  }

  async markSkipped(pageId: string, urlHash: string): Promise<void> {
    await this.updateProperties(pageId, {
      [NOTION_PROPS.status]: status("SKIPPED"),
    });
    await this.appendPageBody(pageId, [
      {
        title: "Skipped",
        content: `Duplicate URL\nurlHash: ${urlHash}`,
      },
    ]);
  }

  async markFailed(pageId: string, error: string): Promise<void> {
    await this.updateProperties(pageId, {
      [NOTION_PROPS.status]: status("FAILED"),
    });
    await this.appendPageBody(pageId, [
      {
        title: "Error",
        content: error,
      },
    ]);
  }

  private async updateProperties(
    pageId: string,
    properties: Record<string, NotionProperty>,
  ) {
    await this.client.pages.update({
      page_id: pageId,
      properties: properties as never,
    });
  }

  private async toSelectLikeProperty(
    propertyName: string,
    value: string | null,
  ): Promise<NotionProperty> {
    const optionName = value ?? "기타 공식";
    const type = await this.getPropertyType(propertyName);
    if (type === "select") {
      return select(optionName);
    }

    return toMultiSelect([optionName]);
  }

  private async getPropertyType(propertyName: string) {
    await this.getDataSourceId();
    return this.dataSourceProperties?.[propertyName]?.type;
  }

  private async replaceResearchReport(
    pageId: string,
    result: ShortsResearchResponse,
    urlHash: string,
    sourceUrl: string,
  ) {
    await this.cleanupResearchReport(pageId);
    await this.appendResearchReport(pageId, result, urlHash, sourceUrl);
  }

  private async appendResearchReport(
    pageId: string,
    result: ShortsResearchResponse,
    urlHash: string,
    sourceUrl: string,
  ) {
    const analysis = result.analysis;
    const report = analysis?.report;
    const sourceSummary = report?.sourceSummary;
    const hookLayer = report?.hookLayer;
    const structureLayer = report?.structureLayer;
    const audioLayer = report?.audioLayer;
    const visualLayer = report?.visualLayer;
    const emotionLayer = report?.emotionLayer;
    const formulaLayer = report?.formulaLayer;
    const hasTranscript =
      result.transcript.available && !!result.transcript.fullText;
    const hasSpeech = hasTranscript;
    const hasAudio =
      result.transcript.source === "openai-stt"
        ? "true"
        : result.transcript.source === "unavailable"
          ? "unknown"
          : "unknown";

    await this.appendResearchReportBody(pageId, [
      {
        title: "--- 리서치 리포트 ---",
        bullets: [],
      },
      {
        title: "📌 요약",
        bullets: [
          `URL: ${sourceUrl}`,
          `Title: ${result.video.title}`,
          `Channel: ${result.video.channel}`,
          `View Count: ${formatNumber(result.video.viewCount)}`,
          `Duration: ${toDurationMs(result.video.duration)}ms`,
          `Transcript Source: ${formatTranscriptSource(result.transcript.source)}`,
          `Has Transcript: ${String(hasTranscript)}`,
          `Has Speech: ${String(hasSpeech)}`,
          `Has Audio: ${hasAudio}`,
          `Content Type: ${sourceSummary?.contentType ?? "unknown"}`,
          `Analysis Confidence: ${sourceSummary?.analysisConfidence ?? "low"}`,
        ],
      },
      {
        title: "🧲 훅 레이어",
        bullets: [
          `Actual Hook: ${hookLayer?.actualHook ?? analysis?.actualHook ?? "없음"}`,
          `Visual Hook: ${hookLayer?.visualHook ?? "없음"}`,
          `Audio Hook: ${hookLayer?.audioHook ?? "없음"}`,
          `Hook Type: ${hookLayer?.hookType ?? analysis?.hookType ?? "없음"}`,
          `Hook Category: ${formatValue(hookLayer?.hookCategory ?? getHookCategory(result))}`,
          `Hook Formula: ${getHookFormulaName(result)}`,
          `Hook Formula Detail: ${getHookFormulaDetail(result)}`,
          ...formatHookFormulaSteps(result),
          `First 3 Seconds: ${hookLayer?.first3Seconds ?? analysis?.first3Sec ?? "없음"}`,
        ],
      },
      {
        title: "🎬 구조 레이어",
        bullets: [
          `Story Pattern: ${structureLayer?.storyPattern ?? analysis?.structure ?? "없음"}`,
          `Scene Flow: ${structureLayer?.sceneFlow ?? "없음"}`,
          `Editing Pattern: ${structureLayer?.editingPattern ?? "없음"}`,
          `Retention Pattern: ${structureLayer?.retentionPattern ?? analysis?.reason ?? "없음"}`,
          `Loop Strategy: ${structureLayer?.loopStrategy ?? "없음"}`,
          `CTA: ${structureLayer?.cta ?? analysis?.cta ?? "없음"}`,
          `CTA Type: ${structureLayer?.ctaType ?? analysis?.ctaType ?? "없음"}`,
          `CTA Purpose: ${structureLayer?.ctaPurpose ?? analysis?.ctaPurpose ?? "없음"}`,
          "Recommended CTAs:",
          ...formatRecommendedCtas(
            structureLayer?.recommendedCtas ?? analysis?.recommendedCtas ?? [],
          ),
        ],
      },
      {
        title: "🔊 오디오 레이어",
        bullets: [
          `Audio Type: ${audioLayer?.audioType ?? "unknown"}`,
          `Audio Pattern: ${audioLayer?.audioPattern ?? "없음"}`,
          `Sound Objects: ${formatValue(audioLayer?.soundObjects ?? [])}`,
          `BGM Mood: ${audioLayer?.bgmMood ?? "unknown"}`,
          `Speech Style: ${audioLayer?.speechStyle ?? "unknown"}`,
          `STT Text: ${audioLayer?.sttText ?? (result.transcript.source === "openai-stt" ? result.transcript.fullText : null) ?? "없음"}`,
        ],
      },
      {
        title: "👀 비주얼 레이어",
        bullets: [
          `Visual Type: ${visualLayer?.visualType ?? "unknown"}`,
          `Main Object: ${visualLayer?.mainObject ?? result.video.title}`,
          `Camera Style: ${visualLayer?.cameraStyle ?? "unknown"}`,
          `Shot Style: ${visualLayer?.shotStyle ?? "unknown"}`,
          `Color Mood: ${visualLayer?.colorMood ?? "unknown"}`,
          `Visual Satisfaction: ${visualLayer?.visualSatisfaction ?? "없음"}`,
        ],
      },
      {
        title: "🧠 감정 레이어",
        bullets: [
          `Primary Emotion: ${emotionLayer?.primaryEmotion ?? analysis?.emotion ?? "없음"}`,
          `Secondary Emotion: ${emotionLayer?.secondaryEmotion ?? "없음"}`,
          `Emotion Flow: ${emotionLayer?.emotionFlow ?? analysis?.emotion ?? "없음"}`,
          `Satisfaction Point: ${emotionLayer?.satisfactionPoint ?? "없음"}`,
        ],
      },
      {
        title: "🧬 공식 레이어",
        bullets: [
          `Creator Formula: ${formulaLayer?.creatorFormula ?? getHookFormulaDetail(result)}`,
          `Visual Formula: ${formulaLayer?.visualFormula ?? "없음"}`,
          `Audio Formula: ${formulaLayer?.audioFormula ?? "없음"}`,
          `Retention Formula: ${formulaLayer?.retentionFormula ?? analysis?.reason ?? "없음"}`,
          `Reproduction Formula: ${formulaLayer?.reproductionFormula ?? getHookFormulaDetail(result)}`,
        ],
      },
      {
        title: "💡 재현 아이디어",
        bullets: formatListItems(
          report?.reproductionIdeas ?? analysis?.ideas ?? [],
        ),
      },
      {
        title: "⚠️ 경고",
        bullets: formatWarnings(result, report?.warnings ?? []),
      },
    ]);
  }

  private async cleanupResearchReport(pageId: string) {
    const blocks = await this.listPageChildren(pageId);
    const reportStartIndex = blocks.findIndex(
      (block) =>
        blockText(block) === "--- Research Report ---" ||
        blockText(block) === "--- 리서치 리포트 ---",
    );

    if (reportStartIndex < 0) {
      return;
    }

    await Promise.all(
      blocks.slice(reportStartIndex).map((block) =>
        this.client.blocks.update({
          block_id: block.id,
          archived: true,
        } as never),
      ),
    );
  }

  private async listPageChildren(pageId: string) {
    const blocks: Array<{ id: string; [key: string]: unknown }> = [];
    let cursor: string | undefined;

    do {
      const response = await this.client.blocks.children.list({
        block_id: pageId,
        start_cursor: cursor,
        page_size: 100,
      });
      blocks.push(...(response.results as Array<{ id: string }>));
      cursor = response.has_more
        ? (response.next_cursor ?? undefined)
        : undefined;
    } while (cursor);

    return blocks;
  }

  private async appendPageBody(
    pageId: string,
    sections: Array<{ title: string; content: string }>,
  ) {
    const children = sections
      .filter((section) => section.title.trim() || section.content.trim())
      .flatMap((section) => [
        headingBlock(section.title),
        ...toParagraphBlocks(section.content),
      ]);

    if (children.length === 0) {
      return;
    }

    await this.client.blocks.children.append({
      block_id: pageId,
      children: children as never,
    });
  }

  private async appendResearchReportBody(
    pageId: string,
    sections: Array<{ title: string; bullets: string[] }>,
  ) {
    const children = sections.flatMap((section) => [
      headingBlock(section.title),
      ...section.bullets.flatMap((bullet) =>
        chunkText(bullet, 1900).map((chunk) => bulletedListItemBlock(chunk)),
      ),
    ]);

    await this.client.blocks.children.append({
      block_id: pageId,
      children: children as never,
    });
  }

  private async getDataSourceId() {
    if (this.dataSourceId) {
      return this.dataSourceId;
    }

    const database = (await this.client.databases.retrieve({
      database_id: this.databaseId,
    })) as { data_sources?: Array<{ id: string }> };
    const dataSourceId = database.data_sources?.[0]?.id;
    if (!dataSourceId) {
      throw new Error("No Notion data source found for database.");
    }

    this.dataSourceId = dataSourceId;
    await this.logDataSourceProperties(dataSourceId);
    return dataSourceId;
  }

  private async logDataSourceProperties(dataSourceId: string) {
    if (this.dataSourcePropertiesLogged) {
      return;
    }

    const dataSource = (await this.client.dataSources.retrieve({
      data_source_id: dataSourceId,
    })) as {
      properties?: Record<
        string,
        { id?: string; type?: string; name?: string }
      >;
    };
    this.dataSourceProperties = dataSource.properties ?? {};
    const properties = Object.entries(dataSource.properties ?? {}).map(
      ([name, property]) => ({
        name,
        id: property.id,
        type: property.type,
      }),
    );

    this.logger?.info(
      {
        databaseId: this.databaseId,
        dataSourceId,
        properties,
      },
      "Notion data source properties loaded",
    );
    this.dataSourcePropertiesLogged = true;
  }
}

const toShortsPage = (page: unknown): NotionShortsPage => {
  const item = page as {
    id: string;
    properties?: Record<string, unknown>;
  };
  const properties = item.properties ?? {};

  return {
    id: item.id,
    url: readUrl(properties[NOTION_PROPS.url]),
    status: readStatus(properties[NOTION_PROPS.status]),
  };
};

const readUrl = (property: unknown) => {
  const value = property as { url?: string };
  return value.url ?? "";
};

const readSelect = (property: unknown) => {
  const value = property as { select?: { name?: string } };
  return value.select?.name ?? null;
};

const readStatus = (property: unknown) => {
  const value = property as { status?: { name?: string } };
  return value.status?.name ?? null;
};

const title = (content: string): NotionProperty => ({
  title: [
    {
      text: {
        content: truncateNotionText(content),
      },
    },
  ],
});

const richText = (content: string): NotionProperty => ({
  rich_text: [
    {
      text: {
        content: truncateNotionText(content),
      },
    },
  ],
});

const select = (name: string): NotionProperty => ({
  select: {
    name,
  },
});

const status = (name: string): NotionProperty => ({
  status: {
    name,
  },
});

const toMultiSelect = (value?: string | string[] | null): NotionProperty => {
  if (!value) {
    return { multi_select: [] };
  }

  const rawValues = Array.isArray(value)
    ? value.flatMap((item) => item.split(","))
    : value.split(",");

  return {
    multi_select: [...new Set(rawValues)]
      .map((item) => item.trim())
      .filter(Boolean)
      .map((name) => ({ name })),
  };
};

const url = (value: string): NotionProperty => ({
  url: value || null,
});

const number = (value: number): NotionProperty => ({
  number: value,
});

const checkbox = (value: boolean): NotionProperty => ({
  checkbox: value,
});

const date = (start: string): NotionProperty => ({
  date: {
    start,
  },
});

const truncateNotionText = (content: string) => content.slice(0, 1900);

const toDurationMs = (duration: number) => Math.round(duration * 1000);

const formatNumber = (value: number) =>
  new Intl.NumberFormat("ko-KR").format(value);

const formatListItems = (items: string[]) =>
  items.length > 0
    ? items.map((item, index) => `${index + 1}. ${item}`)
    : ["없음"];

const formatRecommendedCtas = (items: string[]) =>
  items.length > 0
    ? items.map((item, index) => `${index + 1}. ${item}`)
    : ["없음"];

const formatWarnings = (
  result: ShortsResearchResponse,
  reportWarnings: string[],
): string[] => {
  const warnings = [
    ...reportWarnings,
    ...result.meta.warnings,
    ...(result.error?.message ? [result.error.message] : []),
  ];

  return warnings.length > 0 ? [...new Set(warnings)] : ["없음"];
};

const getHookCategory = (result: ShortsResearchResponse) => {
  const value = result.analysis?.report.hookLayer.hookCategory;
  if (value) {
    return value;
  }

  return result.analysis?.hookType ?? "없음";
};

const getHookFormulaName = (result: ShortsResearchResponse) => {
  const formula =
    result.analysis?.report.hookLayer.hookFormula ??
    result.analysis?.hookFormula ??
    result.analysis?.hookFormulaName;

  if (isHookFormulaObject(formula)) {
    return normalizeFormulaName(formula.name);
  }

  return normalizeFormulaName(formula);
};

const getHookFormulaDetail = (result: ShortsResearchResponse) => {
  const formula =
    result.analysis?.report.hookLayer.hookFormula ??
    result.analysis?.hookFormula;

  if (isHookFormulaObject(formula)) {
    return formula.detail || formula.name || "없음";
  }

  return result.analysis?.hookFormulaDetail ?? formula ?? "없음";
};

const formatHookFormulaSteps = (result: ShortsResearchResponse) => {
  const formula =
    result.analysis?.report.hookLayer.hookFormula ??
    result.analysis?.hookFormula;

  const steps = isHookFormulaObject(formula)
    ? formula.steps
    : splitFormulaSteps(typeof formula === "string" ? formula : "");

  if (steps.length === 0) {
    return ["Hook Formula Steps: 없음"];
  }

  return [
    "Hook Formula Steps:",
    ...steps.map((step, index) => `${index + 1}. ${step}`),
  ];
};

const isHookFormulaObject = (
  value: unknown,
): value is { name?: string; detail?: string; steps?: string[] } =>
  !!value && typeof value === "object";

const normalizeFormulaName = (value: unknown) => {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) {
    return "기타 공식";
  }

  const firstToken = raw
    .split(/→|\+|,|\n/)
    .map((item) => item.trim())
    .filter(Boolean)[0];
  const candidate = firstToken || raw;
  return inferFormulaName(candidate).slice(0, 20);
};

const inferFormulaName = (value: string) => {
  if (value.length <= 20 && !/[.다요]$/.test(value)) {
    return value;
  }

  if (/레시피|요리|재료|조리|냉동|맛/.test(value)) {
    return "간편 레시피 공식";
  }
  if (/시간|남은|마감|기한|일\s*남/.test(value)) {
    return "시간 압박 공식";
  }
  if (/before|after|비포|애프터|전후|변화/.test(value.toLowerCase())) {
    return "비포애프터 공식";
  }
  if (/문제|해결|고민|방법|팁/.test(value)) {
    return "문제 해결 공식";
  }
  if (/결과|공개|보여/.test(value)) {
    return "결과 공개 공식";
  }
  if (/극접사|접사|만족|반복/.test(value)) {
    return "극접사 만족 공식";
  }
  if (/asmr|소리|사운드|음향/.test(value.toLowerCase())) {
    return "몰입형 ASMR 공식";
  }
  if (/도전|목표|선언/.test(value)) {
    return "도전 선언 공식";
  }
  if (/가격|비교|저렴|비싸/.test(value)) {
    return "가격 비교 공식";
  }
  if (/제품|검증|리뷰|테스트/.test(value)) {
    return "제품 검증 공식";
  }
  if (/공감|현실|나만|우리/.test(value)) {
    return "공감 유도 공식";
  }

  return "기타 공식";
};

const splitFormulaSteps = (value: string) =>
  value
    .split(/→|\+|\n/)
    .map((item) => item.trim())
    .filter(Boolean);

const getEmotion = (result: ShortsResearchResponse) =>
  result.analysis?.report.emotionLayer.primaryEmotion ??
  result.analysis?.emotion ??
  "없음";

const formatValue = (value: string | string[] | null | undefined) => {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(", ") : "없음";
  }

  return value || "없음";
};

const formatTranscriptSource = (
  source: ShortsResearchResponse["transcript"]["source"],
) => (source === "unavailable" ? "none" : source);

const blockText = (block: Record<string, unknown>) => {
  const type = block.type as string | undefined;
  if (!type) {
    return "";
  }

  const typed = block[type] as
    | { rich_text?: Array<{ plain_text?: string }> }
    | undefined;

  return typed?.rich_text?.map((text) => text.plain_text ?? "").join("") ?? "";
};

const headingBlock = (content: string) => ({
  object: "block",
  type: "heading_3",
  heading_3: {
    rich_text: [
      {
        type: "text",
        text: {
          content: truncateNotionText(content),
        },
      },
    ],
  },
});

const bulletedListItemBlock = (content: string) => ({
  object: "block",
  type: "bulleted_list_item",
  bulleted_list_item: {
    rich_text: [
      {
        type: "text",
        text: {
          content: truncateNotionText(content),
        },
      },
    ],
  },
});

const toParagraphBlocks = (content: string) =>
  chunkText(content, 1900).map((chunk) => ({
    object: "block",
    type: "paragraph",
    paragraph: {
      rich_text: [
        {
          type: "text",
          text: {
            content: chunk,
          },
        },
      ],
    },
  }));

const chunkText = (content: string, size: number) => {
  const chunks: string[] = [];
  for (let index = 0; index < content.length; index += size) {
    chunks.push(content.slice(index, index + size));
  }
  return chunks;
};
