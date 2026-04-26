import { writeFile } from "node:fs/promises";

import { parseGithubRepoUrl } from "@deeploy/build";

const GITHUB_API_BASE_URL = "https://api.github.com";
const BUILDER_USER_AGENT = "deeploy-builder";

type GithubRepositoryResponse = {
  default_branch?: string;
};

type GithubCommitResponse = {
  sha?: string;
};

export type DownloadedGithubSource = {
  archiveUrl: string;
  commitSha: string | null;
  normalizedUrl: string;
  resolvedBranch: string;
};

async function fetchGithubJson<T>(
  url: string,
  notFoundMessage: string,
  failureMessage: string,
) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": BUILDER_USER_AGENT,
    },
  });

  if (response.status === 404) {
    throw new Error(notFoundMessage);
  }

  if (!response.ok) {
    throw new Error(failureMessage);
  }

  return (await response.json()) as T;
}

export async function resolveGithubSource(repositoryUrl: string) {
  const parsedRepo = parseGithubRepoUrl(repositoryUrl);

  if (!parsedRepo) {
    throw new Error("Unsupported GitHub repository URL.");
  }

  const { owner, repo, normalizedUrl } = parsedRepo;
  const repositoryMetadataUrl = `${GITHUB_API_BASE_URL}/repos/${owner}/${repo}`;
  const repository = await fetchGithubJson<GithubRepositoryResponse>(
    repositoryMetadataUrl,
    "Repository not found or not publicly accessible.",
    "Could not resolve default branch for repository.",
  );
  const resolvedBranch = repository.default_branch?.trim();

  if (!resolvedBranch) {
    throw new Error("Could not resolve default branch for repository.");
  }

  const commitMetadataUrl = `${GITHUB_API_BASE_URL}/repos/${owner}/${repo}/commits/${encodeURIComponent(resolvedBranch)}`;
  const commit = await fetchGithubJson<GithubCommitResponse>(
    commitMetadataUrl,
    "Repository not found or not publicly accessible.",
    "Could not resolve latest commit for repository.",
  );

  return {
    archiveUrl: `${GITHUB_API_BASE_URL}/repos/${owner}/${repo}/zipball/${encodeURIComponent(resolvedBranch)}`,
    commitSha: commit.sha?.trim() || null,
    normalizedUrl,
    resolvedBranch,
  } satisfies DownloadedGithubSource;
}

export async function downloadGithubSourceArchive(
  repositoryUrl: string,
  destinationPath: string,
) {
  const source = await resolveGithubSource(repositoryUrl);
  const response = await fetch(source.archiveUrl, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": BUILDER_USER_AGENT,
    },
  });

  if (response.status === 404) {
    throw new Error("Repository not found or not publicly accessible.");
  }

  if (!response.ok) {
    throw new Error("Could not download repository source archive.");
  }

  const body = await response.arrayBuffer();
  await writeFile(destinationPath, new Uint8Array(body));

  return source;
}
