# The fork's envoy image, built with the upstream image it extends from one checkout
# (.github/workflows/fork-envoy-image.yaml). Run it from the repository root.

variable "LEGION_COMMIT" {}
variable "TAG" {
  default = "fork-envoy:local"
}

target "upstream" {
  context    = "."
  dockerfile = "packages/envoy/docker/Dockerfile"
  args       = { LEGION_COMMIT = LEGION_COMMIT }
  # The one platform the deployments run.
  platforms = ["linux/amd64"]
}

target "upstream-web" {
  inherits = ["upstream"]
  target   = "web"
}

target "image" {
  context    = "."
  dockerfile = "packages/tl-dispatch/docker/Dockerfile"
  target     = "image"
  contexts = {
    upstream     = "target:upstream"
    upstream-web = "target:upstream-web"
  }
  args      = { LEGION_COMMIT = LEGION_COMMIT }
  platforms = ["linux/amd64"]
  tags      = [TAG]
}

target "smoke" {
  inherits = ["image"]
  target   = "smoke"
  tags     = []
  output   = ["type=cacheonly"]
}
