import { createReadStream } from "node:fs";

import Dockerode from "dockerode";

const docker = new Dockerode({ socketPath: "/var/run/docker.sock" });

export async function loadImage(tarPath: string): Promise<void> {
  const stream = createReadStream(tarPath);
  const response = await docker.loadImage(stream);

  await new Promise<void>((resolve, reject) => {
    docker.modem.followProgress(response, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export async function runContainer(
  name: string,
  imageTag: string,
  network: string,
  appPort: number,
): Promise<void> {
  const container = await docker.createContainer({
    name,
    Image: imageTag,
    Env: [`HOST=0.0.0.0`, `PORT=${appPort}`],
    ExposedPorts: { [`${appPort}/tcp`]: {} },
    HostConfig: {
      NetworkMode: network,
      RestartPolicy: { Name: "unless-stopped" },
    },
  });

  await container.start();
}

export async function removeContainer(name: string): Promise<void> {
  try {
    const container = docker.getContainer(name);
    await container.stop();
    await container.remove();
  } catch {
    // container may not exist; ignore
  }
}
