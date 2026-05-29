(function () {
    const canvas = document.getElementById('canvas');
    const game = new Game(canvas);

    const assets = [
        'assets/tileBlue_08.png',
        'assets/tileRed_09.png',
        'assets/tileGreen_10.png',
        'assets/tileYellow_20.png',
        'assets/tileOrange_03.png',
        'assets/element_grey_diamond.png'
    ];

    game.load(assets);
})();
