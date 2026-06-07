const { execSync } = require('node:child_process')

function run(command, cwd) {
  execSync(command, { cwd, stdio: 'inherit' })
}

function hasOriginRemote(cwd) {
  try {
    const result = execSync('git config --get remote.origin.url', {
      cwd,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim()

    return result.length > 0
  } catch {
    return false
  }
}

const root = process.cwd()
const clientDir = `${root}\\client`

if (!hasOriginRemote(root)) {
  console.error('\nDeploy cancelled: no git remote named origin was found in this repository.\n')
  console.error('Run these commands from the project root, then retry:')
  console.error('  git init')
  console.error('  git add .')
  console.error('  git commit -m "Initial commit"')
  console.error('  git branch -M main')
  console.error('  git remote add origin https://github.com/<your-username>/<your-repo>.git')
  console.error('  git push -u origin main\n')
  process.exit(1)
}

try {
  run('npm run deploy', clientDir)
  run('npm run deploy:backend-note', root)
  console.log('\nDeploy helper completed.\n')
} catch (error) {
  console.error('\nDeploy helper failed. See error above.\n')
  process.exit(error.status || 1)
}
