let editor = document.querySelector('.editor')
let btnMain = document.querySelector('.btn-main')
let canvas = document.querySelector('.canvas')
let tools = document.querySelectorAll('.tool')
let sizeSelect = document.querySelector('#size-select')
let galleryList = document.querySelector('#gallery-list')

let hueSlider = document.querySelector('#hue-slider')
let satSlider = document.querySelector('#sat-slider')
let lightSlider = document.querySelector('#light-slider')
let colorPreview = document.querySelector('#color-preview')

const ERASER_COLOR = '#222244'
const STORAGE_KEY = 'piksel_drawings'

let currentTool = 'brush'
let currentColor = '#4fc3f7'
let isDrawing = false
let gridSize = Number(sizeSelect.value)
let gridColors = []

btnMain.addEventListener('click', function () {
    editor.style.display = 'flex'
    editor.scrollIntoView({ behavior: 'smooth' })
})

// пересчёт HSL-ползунков в hex: чтобы кисть, пипетка и заливка
// сравнивали цвета в одном формате
function hslToHex(h, s, l) {
    s = s / 100
    l = l / 100
    let c = (1 - Math.abs(2 * l - 1)) * s
    let x = c * (1 - Math.abs((h / 60) % 2 - 1))
    let m = l - c / 2
    let r = 0, g = 0, b = 0
    if (h < 60) { r = c; g = x }
    else if (h < 120) { r = x; g = c }
    else if (h < 180) { g = c; b = x }
    else if (h < 240) { g = x; b = c }
    else if (h < 300) { r = x; b = c }
    else { r = c; b = x }
    let to255 = v => Math.round((v + m) * 255)
    let toHex = v => v.toString(16).padStart(2, '0')
    return '#' + toHex(to255(r)) + toHex(to255(g)) + toHex(to255(b))
}

function rgbToHex(rgb) {
    let m = rgb.match(/\d+/g)
    if (!m || m.length < 3) {
        return ERASER_COLOR
    }
    let toHex = v => Number(v).toString(16).padStart(2, '0')
    return '#' + toHex(m[0]) + toHex(m[1]) + toHex(m[2])
}

function updateColor() {
    currentColor = hslToHex(Number(hueSlider.value), Number(satSlider.value), Number(lightSlider.value))
    colorPreview.style.backgroundColor = currentColor
}

hueSlider.addEventListener('input', updateColor)
satSlider.addEventListener('input', updateColor)
lightSlider.addEventListener('input', updateColor)

function buildGrid(size) {
    canvas.innerHTML = ''
    canvas.style.gridTemplateColumns = `repeat(${size}, 30px)`
    gridColors = []

    for (let i = 0; i < size * size; i++) {
        gridColors.push(ERASER_COLOR)

        let pixel = document.createElement('div')
        pixel.classList.add('pixel')
        pixel.dataset.index = i

        pixel.addEventListener('mousedown', function () {
            if (currentTool === 'fill') {
                fill(i)
                return
            }
            if (currentTool === 'picker') {
                pickColor(pixel)
                return
            }
            isDrawing = true
            paint(pixel)
        })

        pixel.addEventListener('mouseover', function () {
            if (isDrawing && currentTool !== 'fill') {
                paint(pixel)
            }
        })

        canvas.appendChild(pixel)
    }
}

buildGrid(gridSize)

sizeSelect.addEventListener('change', function () {
    gridSize = Number(sizeSelect.value)
    buildGrid(gridSize)
})

function paint(pixel) {
    let index = Number(pixel.dataset.index)
    if (currentTool === 'brush') {
        pixel.style.backgroundColor = currentColor
        gridColors[index] = currentColor
    } else if (currentTool === 'eraser') {
        pixel.style.backgroundColor = ERASER_COLOR
        gridColors[index] = ERASER_COLOR
    }
}

function pickColor(pixel) {
    let picked = pixel.style.backgroundColor || ERASER_COLOR
    currentColor = rgbToHex(picked)
    colorPreview.style.backgroundColor = currentColor
    setTool('brush')
}

function setTool(name) {
    currentTool = name
    for (let t of tools) {
        if (t.dataset.tool === name) {
            document.querySelector('.tool.active').classList.remove('active')
            t.classList.add('active')
        }
    }
}

// заливка связной области одного цвета: обход в ширину по очереди.
// Заливка тем же цветом прерывается сразу — иначе был бы бесконечный цикл
function fill(startIndex) {
    let target = gridColors[startIndex]
    if (target === currentColor) {
        return
    }

    let queue = [startIndex]

    while (queue.length > 0) {
        let index = queue.shift()
        let x = index % gridSize
        let y = Math.floor(index / gridSize)

        if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) {
            continue
        }
        if (gridColors[index] !== target) {
            continue
        }

        gridColors[index] = currentColor
        canvas.children[index].style.backgroundColor = currentColor

        queue.push(index - 1)
        queue.push(index + 1)
        queue.push(index - gridSize)
        queue.push(index + gridSize)
    }
}

document.addEventListener('mouseup', function () {
    isDrawing = false
})

// хранилище рисунков: массив {size, colors, date} в localStorage
function getDrawings() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
}

function saveToStorage() {
    let drawings = getDrawings()
    drawings.push({
        size: gridSize,
        colors: gridColors.slice(),
        date: new Date().toLocaleString()
    })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drawings))
    renderGallery()
}

function loadDrawing(drawing) {
    gridSize = drawing.size
    sizeSelect.value = String(gridSize)
    buildGrid(gridSize)

    for (let i = 0; i < drawing.colors.length; i++) {
        gridColors[i] = drawing.colors[i]
        canvas.children[i].style.backgroundColor = drawing.colors[i]
    }

    editor.style.display = 'flex'
    editor.scrollIntoView({ behavior: 'smooth' })
}

function deleteDrawing(index) {
    let drawings = getDrawings()
    drawings.splice(index, 1)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drawings))
    renderGallery()
}

function renderGallery() {
    galleryList.innerHTML = ''
    let drawings = getDrawings()

    if (drawings.length === 0) {
        let empty = document.createElement('p')
        empty.classList.add('gallery-empty')
        empty.textContent = 'Пока ничего не сохранено. Нарисуйте что-нибудь и нажмите «Сохранить».'
        galleryList.appendChild(empty)
        return
    }

    drawings.forEach(function (drawing, index) {
        let item = document.createElement('div')
        item.classList.add('gallery-item')

        let thumb = document.createElement('canvas')
        thumb.classList.add('thumb')
        thumb.width = 100
        thumb.height = 100
        let ctx = thumb.getContext('2d')
        let cell = 100 / drawing.size
        for (let i = 0; i < drawing.colors.length; i++) {
            ctx.fillStyle = drawing.colors[i]
            ctx.fillRect((i % drawing.size) * cell, Math.floor(i / drawing.size) * cell, cell, cell)
        }

        let date = document.createElement('span')
        date.classList.add('item-date')
        date.textContent = drawing.date

        let btns = document.createElement('div')
        btns.classList.add('item-btns')

        let loadBtn = document.createElement('button')
        loadBtn.textContent = 'Открыть'
        loadBtn.addEventListener('click', function () {
            loadDrawing(drawing)
        })

        let delBtn = document.createElement('button')
        delBtn.textContent = 'Удалить'
        delBtn.addEventListener('click', function () {
            deleteDrawing(index)
        })

        btns.appendChild(loadBtn)
        btns.appendChild(delBtn)
        item.appendChild(thumb)
        item.appendChild(date)
        item.appendChild(btns)
        galleryList.appendChild(item)
    })
}

renderGallery()

function downloadPng() {
    let scale = 10
    let imgCanvas = document.createElement('canvas')
    imgCanvas.width = gridSize * scale
    imgCanvas.height = gridSize * scale
    let ctx = imgCanvas.getContext('2d')

    for (let i = 0; i < gridColors.length; i++) {
        let x = (i % gridSize) * scale
        let y = Math.floor(i / gridSize) * scale
        ctx.fillStyle = gridColors[i]
        ctx.fillRect(x, y, scale, scale)
    }

    let link = document.createElement('a')
    link.download = 'piksel-drawing.png'
    link.href = imgCanvas.toDataURL('image/png')
    link.click()
}

for (let tool of tools) {
    tool.addEventListener('click', function () {
        if (tool.classList.contains('clear-btn')) {
            let pixels = document.querySelectorAll('.pixel')
            for (let p of pixels) {
                p.style.backgroundColor = ERASER_COLOR
            }
            for (let i = 0; i < gridColors.length; i++) {
                gridColors[i] = ERASER_COLOR
            }
        } else if (tool.classList.contains('save-btn')) {
            saveToStorage()
        } else if (tool.classList.contains('download-btn')) {
            downloadPng()
        } else {
            setTool(tool.dataset.tool)
        }
    })
}

let logo = document.querySelector('.logo')
logo.addEventListener('click', function () {
    logo.style.transition = 'transform 0.3s'
    logo.style.transform = 'scale(1.3)'
    setTimeout(function () {
        logo.style.transform = 'scale(1)'
    }, 300)
})
