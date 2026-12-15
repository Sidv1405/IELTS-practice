/*
 * Mẹo làm bài theo dạng câu hỏi IELTS Reading, viết bằng tiếng Việt.
 * Nội dung do dự án IELTS-practice VN tự biên soạn, phát hành theo GPL-3.0
 * cùng mã nguồn. Không dịch hay chép từ lời giải của đề.
 * Dùng trong js/runtime/questionTypeTips.js, hiện dưới bảng kết quả khi có câu sai.
 */
(function registerQuestionTips(global) {
    'use strict';
    global.__QUESTION_TYPE_TIPS__ = global.__QUESTION_TYPE_TIPS__ || {};
    global.__QUESTION_TYPE_TIPS__['vi-VN'] = {
        version: 1,
        locale: 'vi-VN',
        source: { name: 'IELTS-practice VN (tự biên soạn)', license: 'GPL-3.0' },
        types: {
            'true-false-not-given': [
                'TRUE khi bài đọc nói đúng ý câu hỏi, FALSE khi bài đọc nói ngược lại. NOT GIVEN khi bài đọc không nói gì để khẳng định hay phủ định.',
                'Chú ý từ giới hạn như all, only, always, never, most, some. Chỉ cần lệch một từ như vậy là đáp án có thể đổi từ TRUE sang FALSE.',
                'Không dùng hiểu biết của mình. Một điều đúng ngoài đời vẫn là NOT GIVEN nếu bài đọc không nhắc tới.',
                'Câu hỏi thường theo thứ tự trong bài, nên khi tìm được câu trước thì câu sau nằm ở phía dưới.'
            ],
            'yes-no-not-given': [
                'Dạng này hỏi về quan điểm của tác giả, không hỏi về sự kiện. YES khi tác giả đồng ý, NO khi tác giả phản đối, NOT GIVEN khi tác giả không bày tỏ ý kiến.',
                'Tìm các từ thể hiện thái độ như argue, claim, believe, it is clear that, unfortunately.',
                'Ý kiến của người khác được trích trong bài chưa chắc là ý kiến của tác giả.'
            ],
            'multiple-choice': [
                'Đọc kỹ câu hỏi trước khi đọc các phương án, và gạch chân từ khoá để tìm đúng đoạn trong bài.',
                'Phương án lặp lại nguyên văn nhiều từ trong bài thường là bẫy. Đáp án đúng hay diễn đạt lại bằng từ khác.',
                'Loại từng phương án bằng bằng chứng trong bài: sai, không được nhắc tới, hoặc đúng nhưng không trả lời câu hỏi.'
            ],
            'heading-matching': [
                'Tiêu đề phải nói được ý chính của cả đoạn, không phải một chi tiết trong đoạn.',
                'Đọc câu đầu và câu cuối của đoạn trước, vì ý chính thường nằm ở đó.',
                'Làm các đoạn dễ trước để loại bớt tiêu đề. Tiêu đề chỉ khớp với một chi tiết nhỏ thường là bẫy.'
            ],
            'matching-information': [
                'Câu hỏi tìm một chi tiết, không phải ý chính, nên thông tin có thể nằm ở giữa đoạn.',
                'Một đoạn có thể được dùng nhiều lần hoặc không được dùng, trừ khi đề nói khác.',
                'Câu hỏi không theo thứ tự bài đọc. Hãy đọc lướt cả bài một lần và ghi chú ý của từng đoạn.'
            ],
            'matching-features': [
                'Gạch chân tên riêng (người, nơi chốn, năm) trong bài trước, vì chúng dễ tìm lại.',
                'Đọc kỹ phần xung quanh mỗi tên để biết người đó nói hoặc làm gì, rồi so với từng câu.',
                'Ý trong câu hỏi thường được diễn đạt lại, nên đừng chỉ tìm từ trùng.'
            ],
            'matching-people-ideas': [
                'Đánh dấu mọi chỗ trong bài có nhắc tới mỗi người, vì một người có thể xuất hiện ở nhiều đoạn.',
                'Chú ý động từ dẫn ý kiến như suggest, argue, found, doubt để biết người đó thật sự nghĩ gì.',
                'Đáp án dựa trên ý của người đó, không dựa trên câu kể của tác giả về họ.'
            ],
            'summary-completion': [
                'Đọc cả đoạn tóm tắt trước để biết nó tóm tắt phần nào của bài.',
                'Đoán loại từ cần điền (danh từ, động từ, tính từ, số) từ ngữ pháp của câu.',
                'Kiểm tra giới hạn số từ, ví dụ NO MORE THAN TWO WORDS, và viết đúng chính tả như trong bài.'
            ],
            'sentence-completion': [
                'Câu sau khi điền phải đúng ngữ pháp và đúng ý bài đọc.',
                'Với dạng nối phần cuối câu, loại các phần cuối không hợp ngữ pháp trước.',
                'Kiểm tra giới hạn số từ và chép từ đúng như trong bài, kể cả số ít hay số nhiều.'
            ],
            'short-answer': [
                'Gạch chân từ để hỏi (what, when, how many) để biết cần trả lời loại thông tin nào.',
                'Chép từ nguyên văn trong bài và giữ đúng giới hạn số từ.',
                'Câu hỏi thường theo thứ tự trong bài.'
            ],
            'table-completion': [
                'Đọc tiêu đề cột và hàng để biết mỗi ô cần loại thông tin gì.',
                'Các ô cùng cột thường cùng loại từ, nên nhìn ô đã có sẵn để đoán ô cần điền.',
                'Kiểm tra giới hạn số từ và chính tả.'
            ],
            'flow-chart': [
                'Lưu đồ đi theo trình tự các bước, nên tìm đoạn mô tả quy trình trong bài.',
                'Chú ý từ chỉ thứ tự như first, then, after, finally.',
                'Kiểm tra giới hạn số từ và chép đúng từ trong bài.'
            ],
            'diagram-labelling': [
                'Xem kỹ sơ đồ trước để biết nó mô tả vật hay quá trình nào.',
                'Tìm các từ chỉ vị trí như above, below, inside, attached to trong bài.',
                'Kiểm tra giới hạn số từ và chép đúng từ trong bài.'
            ],
            other: [
                'Đọc kỹ hướng dẫn của đề, nhất là giới hạn số từ và cách ghi đáp án.',
                'Tìm bằng chứng trong bài cho từng đáp án, thay vì chọn theo cảm giác.',
                'Bấm vào số câu trong bảng kết quả để xem lại đoạn chứa đáp án.'
            ]
        }
    };
})(typeof window !== 'undefined' ? window : globalThis);
